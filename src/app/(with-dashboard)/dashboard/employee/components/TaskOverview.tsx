import { ITaskOverview, IRecentTask } from "@/types/dashboard.type";
import { customFormatDate, FORMAT_PRESETS } from "@/utils/date-format.utils";
import { HiOutlineBriefcase, HiOutlineArrowRight } from "react-icons/hi2";
import Link from "next/link";

interface ITaskOverviewProps {
  taskOverview: ITaskOverview;
}

export default function TaskOverview({ taskOverview }: ITaskOverviewProps) {
  const recentTasks = taskOverview?.recentTasks || [];

  return (
    <div className="bg-base-200/50 backdrop-blur-sm rounded-2xl border border-base-300 shadow-xs p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between pb-4 border-b border-base-300 mb-4">
          <div className="flex items-center gap-2">
            <HiOutlineBriefcase className="text-primary text-2xl" />
            <h3 className="text-lg font-bold text-base-content">
              Active Projects & Work
            </h3>
          </div>
          <Link
            href="/projects"
            className="btn btn-outline btn-primary btn-xs rounded-lg gap-1 font-semibold"
          >
            All Projects
            <HiOutlineArrowRight className="text-xs" />
          </Link>
        </div>

        {/* Project Stats Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="text-center p-3 bg-base-100 rounded-xl border border-base-300/80">
            <div className="text-xl font-extrabold text-primary font-mono">
              {taskOverview.assigned || 0}
            </div>
            <div className="text-[11px] font-medium text-base-content/60 mt-0.5">Assigned</div>
          </div>
          <div className="text-center p-3 bg-base-100 rounded-xl border border-base-300/80">
            <div className="text-xl font-extrabold text-info font-mono">
              {taskOverview.inProgress || 0}
            </div>
            <div className="text-[11px] font-medium text-base-content/60 mt-0.5">In Progress</div>
          </div>
          <div className="text-center p-3 bg-base-100 rounded-xl border border-base-300/80">
            <div className="text-xl font-extrabold text-success font-mono">
              {taskOverview.completed || 0}
            </div>
            <div className="text-[11px] font-medium text-base-content/60 mt-0.5">Completed</div>
          </div>
          <div className="text-center p-3 bg-base-100 rounded-xl border border-base-300/80">
            <div className="text-xl font-extrabold text-warning font-mono">
              {taskOverview.overdue || 0}
            </div>
            <div className="text-[11px] font-medium text-base-content/60 mt-0.5">Milestones</div>
          </div>
        </div>

        {/* Recent Project Involvements */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-base-content/60 mb-2.5">
            Current Project Assignments
          </h4>
          <div className="space-y-2">
            {recentTasks.length > 0 ? (
              recentTasks.slice(0, 4).map((task: IRecentTask, index: number) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-base-100 rounded-xl border border-base-300/80 text-xs hover:border-primary/40 transition-colors"
                >
                  <div className="flex-1 min-w-0 pr-3">
                    <div className="font-bold text-base-content truncate">
                      {task.title || "Project Assignment"}
                    </div>
                    <div className="text-base-content/60 mt-0.5 truncate">
                      {task.project} • Target {customFormatDate(task.dueDate, FORMAT_PRESETS.SHORT_DATE)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="badge badge-xs badge-primary font-medium">
                      {task.priority || "ACTIVE"}
                    </span>
                    <span className="badge badge-xs badge-ghost text-base-content/70">
                      {task.status || "IN_PROGRESS"}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-base-content/50 italic py-2">
                No active project assignments.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
