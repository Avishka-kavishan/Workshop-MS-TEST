import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { computeWorkshopStatus } from '@/lib/workshopStatus';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const data = await getDb();
    const organizations = (data.organizations || []).filter((o) => o.isActive && o.id !== 'org-moe');
    const workshops = data.workshops || [];
    const aipPlans = data.aipPlans || [];
    const aipActivities = data.aipActivities || [];

    // Focus on MOE branches and active host/organizing branches that have activity or are MOE level
    const branches = organizations.filter(
      (o) =>
        o.typeId === 'ot-moe' ||
        o.typeId === 'ot-nie' ||
        o.unitType === 'branch' ||
        workshops.some((w) => w.organizingOrgId === o.id || w.placeId === o.id || w.targetOrgId === o.id) ||
        aipActivities.some((a) => a.branchId === o.id)
    );

    const branchProgress = branches.map((branch) => {
      const branchWorkshops = workshops.filter(
        (w) =>
          w.organizingOrgId === branch.id ||
          w.placeId === branch.id ||
          w.targetOrgId === branch.id
      );

      let completedWorkshops = 0;
      let inProgressWorkshops = 0;
      let scheduledWorkshops = 0;

      for (const w of branchWorkshops) {
        const st = computeWorkshopStatus(w).status;
        if (st === 'Completed') completedWorkshops++;
        else if (st === 'In Progress') inProgressWorkshops++;
        else scheduledWorkshops++;
      }

      const totalWorkshops = branchWorkshops.length;
      const workshopProgressPct =
        totalWorkshops > 0 ? Math.round((completedWorkshops / totalWorkshops) * 100) : 0;

      // Latest AIP plan & activities for this branch
      const branchPlans = aipPlans.filter((p) => p.branchId === branch.id);
      const latestPlan = branchPlans.sort(
        (a, b) => Number(b.amendmentNumber || 0) - Number(a.amendmentNumber || 0)
      )[0];

      const latestAmendNum = latestPlan ? Number(latestPlan.amendmentNumber || 0) : 0;
      const branchActivities = aipActivities.filter(
        (a) => a.branchId === branch.id && Number(a.amendmentNumber || 0) === latestAmendNum
      );

      const totalEstimatedCost = branchActivities.reduce(
        (sum, a) => sum + (Number(a.estimatedCost) || 0),
        0
      );
      const totalFinancialProgress = branchActivities.reduce(
        (sum, a) => sum + (Number(a.financialProgress) || 0),
        0
      );
      const financialProgressPct =
        totalEstimatedCost > 0
          ? Math.min(100, Math.round((totalFinancialProgress / totalEstimatedCost) * 100))
          : 0;

      const physicalPcts = branchActivities
        .map((a) => parseFloat(String(a.physicalProgressPct || '').replace('%', '')))
        .filter((n) => !Number.isNaN(n));
      const physicalProgressPct =
        physicalPcts.length > 0
          ? Math.min(100, Math.round(physicalPcts.reduce((s, n) => s + n, 0) / physicalPcts.length))
          : 0;

      // Overall combined progress (if branch has both workshops & AIP activities, average them; otherwise whichever exists)
      let overallProgressPct = 0;
      if (totalWorkshops > 0 && branchActivities.length > 0) {
        overallProgressPct = Math.round((workshopProgressPct + physicalProgressPct) / 2);
      } else if (totalWorkshops > 0) {
        overallProgressPct = workshopProgressPct;
      } else if (branchActivities.length > 0) {
        overallProgressPct = physicalProgressPct;
      }

      return {
        branchId: branch.id,
        branchName: branch.name,
        code: branch.code,
        totalWorkshops,
        completedWorkshops,
        inProgressWorkshops,
        scheduledWorkshops,
        workshopProgressPct,
        aipStatus: latestPlan?.status || 'Not Started',
        aipActivityCount: branchActivities.length,
        totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
        totalFinancialProgress: Math.round(totalFinancialProgress * 100) / 100,
        financialProgressPct,
        physicalProgressPct,
        overallProgressPct,
      };
    });

    // Sort branches with activity/workshops first, then alphabetically
    branchProgress.sort((a, b) => {
      const aActivity = a.totalWorkshops + a.aipActivityCount;
      const bActivity = b.totalWorkshops + b.aipActivityCount;
      if (bActivity !== aActivity) return bActivity - aActivity;
      return a.branchName.localeCompare(b.branchName);
    });

    const activeBranchesCount = branchProgress.length;
    const avgOverallProgress =
      activeBranchesCount > 0
        ? Math.round(
            branchProgress.reduce((s, b) => s + b.overallProgressPct, 0) / activeBranchesCount
          )
        : 0;

    return NextResponse.json({
      branchProgress,
      summary: {
        totalBranches: activeBranchesCount,
        avgOverallProgress,
        totalAipActivities: branchProgress.reduce((s, b) => s + b.aipActivityCount, 0),
        approvedPlans: branchProgress.filter((b) => b.aipStatus === 'Approved').length,
      },
    });
  } catch (err: any) {
    console.error('Error computing branch progress:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load branch progress' }, { status: 500 });
  }
}
