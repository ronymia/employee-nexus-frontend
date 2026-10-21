import Link from "next/link";
import {
  HiOutlineClipboardList,
  HiOutlineCheckCircle,
  HiOutlineCalendar,
  HiOutlineCurrencyDollar,
} from "react-icons/hi";
import {
  IAttendanceSummary,
  ITaskOverview,
  ILeaveSummary,
  IPayrollSummaryEmployee,
} from "@/types/dashboard.type";

interface IQuickStatsGridProps {
  attendanceSummary: IAttendanceSummary;
  taskOverview: ITaskOverview;
  leaveSummary: ILeaveSummary;
  payrollSummary: IPayrollSummaryEmployee;
}

export default function QuickStatsGrid({
  attendanceSummary,
  taskOverview,
  leaveSummary,
  payrollSummary,
}: IQuickStatsGridProps) {
  const totalLeaveDays =
    leaveSummary.availableLeaves?.reduce(
      (acc, leave) => acc + (leave.remaining || 0),
      0,
    ) || 0;

  const netSalaryFormatted =
    payrollSummary?.currentMonth?.netPay >= 1000
      ? `$${(payrollSummary.currentMonth.netPay / 1000).toFixed(1)}K`
      : `$${payrollSummary?.currentMonth?.netPay || 0}`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Link
        href="/my-activities/attendance-request"
        className="block transition-transform duration-200 hover:scale-[1.02]"
      >
        <QuickStatCard
          title="Attendance Rate"
          value={`${attendanceSummary.thisMonth.attendanceRate}%`}
          subtitle={`${attendanceSummary.thisMonth.totalPresent} Present Days This Month`}
          icon={<HiOutlineCheckCircle className="text-2xl" />}
          gradient="from-emerald-500 to-teal-400"
        />
      </Link>

      <Link
        href="/projects"
        className="block transition-transform duration-200 hover:scale-[1.02]"
      >
        <QuickStatCard
          title="Assigned Projects"
          value={taskOverview.inProgress || taskOverview.assigned || 0}
          subtitle={`${taskOverview.assigned || 0} Active Project Involvements`}
          icon={<HiOutlineClipboardList className="text-2xl" />}
          gradient="from-blue-500 to-indigo-400"
        />
      </Link>

      <Link
        href="/my-activities/leave-request"
        className="block transition-transform duration-200 hover:scale-[1.02]"
      >
        <QuickStatCard
          title="Leave Balance"
          value={`${totalLeaveDays} Days`}
          subtitle="Available Annual & Sick Quota"
          icon={<HiOutlineCalendar className="text-2xl" />}
          gradient="from-purple-500 to-pink-400"
        />
      </Link>

      <Link
        href="/payslips"
        className="block transition-transform duration-200 hover:scale-[1.02]"
      >
        <QuickStatCard
          title="Current Net Salary"
          value={netSalaryFormatted}
          subtitle={`Status: ${payrollSummary.currentMonth.status || "PROCESSING"}`}
          icon={<HiOutlineCurrencyDollar className="text-2xl" />}
          gradient="from-amber-500 to-orange-400"
        />
      </Link>
    </div>
  );
}

// Internal Quick Stat Card Component
interface IQuickStatCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  gradient: string;
}

function QuickStatCard({
  title,
  value,
  subtitle,
  icon,
  gradient,
}: IQuickStatCardProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-base-200/50 border border-base-300 shadow-xs hover:shadow-md transition-all duration-200 p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-base-content/60 uppercase tracking-wider mb-1 truncate">
            {title}
          </p>
          <h3 className="text-2xl md:text-3xl font-extrabold text-base-content tracking-tight mb-1 truncate">
            {value}
          </h3>
          <p className="text-xs text-base-content/60 truncate">{subtitle}</p>
        </div>
        <div
          className={`bg-gradient-to-br ${gradient} p-3 rounded-xl text-white shadow-xs flex-shrink-0`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
