import {
  ILeaveSummary,
  IAvailableLeave,
  IUpcomingLeaveEmployee,
} from "@/types/dashboard.type";
import { customFormatDate, FORMAT_PRESETS } from "@/utils/date-format.utils";
import { HiOutlineCalendar, HiOutlinePlus } from "react-icons/hi2";
import Link from "next/link";

interface ILeaveBalanceCardProps {
  leaveSummary: ILeaveSummary;
}

export default function LeaveBalanceCard({
  leaveSummary,
}: ILeaveBalanceCardProps) {
  const availableLeaves = leaveSummary?.availableLeaves || [];
  const upcomingLeaves = leaveSummary?.upcomingLeaves || [];

  return (
    <div className="bg-base-200/50 backdrop-blur-sm rounded-2xl border border-base-300 shadow-xs p-6 h-full flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between pb-4 border-b border-base-300 mb-4">
          <div className="flex items-center gap-2">
            <HiOutlineCalendar className="text-primary text-2xl" />
            <h3 className="text-lg font-bold text-base-content">
              Leave Quota & Balance
            </h3>
          </div>
          <Link
            href="/my-activities/leave-request"
            className="btn btn-outline btn-primary btn-xs rounded-lg gap-1 font-semibold"
          >
            <HiOutlinePlus className="text-xs" />
            Apply Leave
          </Link>
        </div>

        {/* Quota Progress Bars */}
        <div className="space-y-3.5 overflow-y-auto max-h-[280px] pr-1">
          {availableLeaves.length > 0 ? (
            availableLeaves.map((leave: IAvailableLeave, index: number) => {
              const totalDays = leave.total || 0;
              const usedDays = leave.used || 0;
              const remainingDays = leave.remaining || 0;
              const remainingPercent =
                totalDays > 0 ? Math.min(100, Math.round((remainingDays / totalDays) * 100)) : 0;

              return (
                <div
                  key={index}
                  className="p-3.5 bg-base-100/80 rounded-xl border border-base-300/80 shadow-2xs hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-base-content">
                      {leave.leaveType}
                    </span>
                    <span className="text-xs font-medium text-base-content/60">
                      <span className="text-base-content font-bold">{usedDays}</span>/{totalDays} days used
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 bg-base-300 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-primary h-full rounded-full transition-all duration-500"
                        style={{ width: `${remainingPercent}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-primary min-w-[50px] text-right">
                      {remainingDays} left
                    </span>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-sm text-base-content/60">
              No leave policies assigned to your employment status.
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Leaves */}
      <div className="mt-4 pt-4 border-t border-base-300">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-base-content/60 mb-2.5">
          Upcoming Scheduled Leaves
        </h4>
        {upcomingLeaves.length > 0 ? (
          <div className="space-y-2">
            {upcomingLeaves.map(
              (leave: IUpcomingLeaveEmployee, index: number) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-base-100/90 border border-base-300 rounded-xl text-xs"
                >
                  <div>
                    <div className="font-semibold text-base-content">
                      {leave.leaveType}
                    </div>
                    <div className="text-base-content/60 mt-0.5">
                      {customFormatDate(leave.startDate, FORMAT_PRESETS.SHORT_DATE)}{" "}
                      - {customFormatDate(leave.endDate, FORMAT_PRESETS.SHORT_DATE)}
                    </div>
                  </div>
                  <span className="badge badge-sm badge-success font-medium uppercase">
                    {leave.status}
                  </span>
                </div>
              ),
            )}
          </div>
        ) : (
          <p className="text-xs text-base-content/50 italic py-1">
            No upcoming approved leaves. You are fully scheduled!
          </p>
        )}
      </div>
    </div>
  );
}
