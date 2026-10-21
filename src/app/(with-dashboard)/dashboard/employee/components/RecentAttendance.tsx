import { IRecentAttendance } from "@/types/dashboard.type";
import { customFormatDate } from "@/utils/date-format.utils";
import { HiOutlineClock } from "react-icons/hi2";

interface IRecentAttendanceProps {
  recentAttendance: IRecentAttendance[];
}

export default function RecentAttendance({
  recentAttendance,
}: IRecentAttendanceProps) {
  const records = recentAttendance || [];

  const getStatusBadge = (status: string) => {
    const s = (status || "").toLowerCase();
    if (s === "approved" || s === "present") {
      return <span className="badge badge-sm badge-success font-medium">Approved</span>;
    }
    if (s === "pending") {
      return <span className="badge badge-sm badge-warning font-medium">Pending Review</span>;
    }
    if (s === "late") {
      return <span className="badge badge-sm badge-warning font-medium">Late</span>;
    }
    if (s === "on_leave") {
      return <span className="badge badge-sm badge-info font-medium">On Leave</span>;
    }
    return <span className="badge badge-sm badge-error font-medium">{status || "Absent"}</span>;
  };

  const formatPunchTime = (isoString?: string) => {
    if (!isoString) return <span className="text-base-content/40">—</span>;
    return customFormatDate(isoString, "hh:mm A");
  };

  return (
    <div className="bg-base-200/50 backdrop-blur-sm rounded-2xl border border-base-300 shadow-xs p-6">
      <div className="flex items-center justify-between pb-4 border-b border-base-300 mb-4">
        <div className="flex items-center gap-2">
          <HiOutlineClock className="text-primary text-2xl" />
          <h3 className="text-lg font-bold text-base-content">
            Recent Attendance History
          </h3>
        </div>
        <span className="text-xs text-base-content/60 font-medium">
          Last 7 Days
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="table table-sm w-full">
          <thead>
            <tr className="border-base-300 text-base-content/60 text-xs">
              <th>Date</th>
              <th>Status</th>
              <th>Clock In</th>
              <th>Clock Out</th>
              <th>Work Session</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-base-300/60">
            {records.length > 0 ? (
              records.map((record, index) => {
                const hasClockIn = !!record.checkInTime;
                const hasClockOut = !!record.checkOutTime;

                let durationText = "—";
                if (hasClockIn && hasClockOut) {
                  const inMs = new Date(record.checkInTime).getTime();
                  const outMs = new Date(record.checkOutTime).getTime();
                  const diffMinutes = Math.max(0, Math.floor((outMs - inMs) / 60000));
                  const h = Math.floor(diffMinutes / 60);
                  const m = diffMinutes % 60;
                  durationText = `${h}h ${m}m`;
                }

                return (
                  <tr key={index} className="hover:bg-base-100/50 transition-colors">
                    <td className="font-medium text-base-content whitespace-nowrap">
                      {customFormatDate(record.date, "ddd, MMM DD, YYYY")}
                    </td>
                    <td>{getStatusBadge(record.status)}</td>
                    <td className="font-mono text-xs text-base-content/80">
                      {formatPunchTime(record.checkInTime)}
                    </td>
                    <td className="font-mono text-xs text-base-content/80">
                      {formatPunchTime(record.checkOutTime)}
                    </td>
                    <td className="font-mono text-xs font-semibold text-primary">
                      {durationText}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="text-center py-8 text-base-content/60 text-sm">
                  No recent attendance punches recorded.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
