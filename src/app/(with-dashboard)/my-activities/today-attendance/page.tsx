"use client";

// ==================== EXTERNAL IMPORTS ====================
import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { motion } from "motion/react";
import {
  PiClock,
  PiCalendar,
  PiEye,
  PiMagnifyingGlass,
  PiArrowsClockwise,
  PiBriefcase,
  PiMapPin,
} from "react-icons/pi";
import {
  IoPlay,
  IoPause,
  IoTimeOutline,
  IoBriefcaseOutline,
  IoLocationOutline,
} from "react-icons/io5";
import toast from "react-hot-toast";
import dayjs from "dayjs";

// ==================== INTERNAL IMPORTS ====================
import useAuthGuard from "@/hooks/useAuthGuard";
import useAppStore from "@/hooks/useAppStore";
import AttendanceStatusBadge from "@/components/ui/AttendanceStatusBadge";
import AttendanceRecord from "@/app/(with-dashboard)/attendance-management/attendance/components/AttendanceRecord";
import { usePunchInMutation, usePunchOut } from "@/graphql/punchIn-punchOut.api";
import { GET_ATTENDANCES } from "@/graphql/attendance.api";
import { GET_ACTIVE_EMPLOYEE_WORK_SITES } from "@/graphql/employee-work-site.api";
import { GET_USER_PROJECTS } from "@/graphql/project.api";
import { IAttendance } from "@/types/attendance.type";
import { IEmployeeWorkSite } from "@/types/employee-work-site.type";
import { IUserProjectMember } from "@/types/project.type";
import { minutesToHoursAndMinutes } from "@/utils/time.utils";
import { customFormatDate } from "@/utils/date-format.utils";

// ==================== GRAPHQL QUERIES ====================
const GET_TODAY_ATTENDANCE = gql`
  query GetTodayAttendance {
    getTodayAttendance {
      message
      statusCode
      success
      data {
        id
        userId
        date
        scheduleMinutes
        totalMinutes
        breakMinutes
        status
        createdAt
        updatedAt
        punchRecords {
          id
          attendanceId
          projectId
          workSiteId
          punchIn
          punchOut
          notes
          workMinutes
          breakMinutes
          punchInIp
          punchOutIp
          punchInDevice
          punchOutDevice
          project {
            id
            name
          }
          workSite {
            id
            name
          }
        }
      }
    }
  }
`;

// Helper: Format seconds into HH:MM:SS
function formatDurationHMS(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function TodayAttendancePage() {
  useAuthGuard();
  const user = useAppStore((state) => state.user);

  // ==================== LOCAL STATE ====================
  const [currentDateTime, setCurrentDateTime] = useState<Date>(new Date());
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);
  const [selectedAttendanceForModal, setSelectedAttendanceForModal] =
    useState<IAttendance | null>(null);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState<boolean>(false);

  // History filtering state
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [datePreset, setDatePreset] = useState<"all" | "week" | "month">("all");

  // Workstation selection inputs
  const [selectedWorkSiteId, setSelectedWorkSiteId] = useState<string>("");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [sessionNote, setSessionNote] = useState<string>("");

  // ==================== GRAPHQL HOOKS ====================
  const {
    data: todayData,
    refetch: refetchToday,
  } = useQuery<any>(GET_TODAY_ATTENDANCE, {
    fetchPolicy: "network-only",
  });

  const {
    data: historyData,
    loading: historyLoading,
    refetch: refetchHistory,
  } = useQuery<{
    attendances: {
      data: IAttendance[];
    };
  }>(GET_ATTENDANCES, {
    variables: {
      query: {
        userId: Number(user?.id),
      },
    },
    skip: !user?.id,
    fetchPolicy: "network-only",
  });

  // Query assigned work sites
  const { data: workSitesData } = useQuery<{
    getActiveWorkSites: {
      data: IEmployeeWorkSite[];
    };
  }>(GET_ACTIVE_EMPLOYEE_WORK_SITES, {
    variables: { userId: Number(user?.id) },
    skip: !user?.id,
  });

  // Query assigned user projects
  const { data: projectsData } = useQuery<{
    userProjects: {
      data: IUserProjectMember[];
    };
  }>(GET_USER_PROJECTS, {
    variables: { userId: Number(user?.id) },
    skip: !user?.id,
  });

  const { punchIn, loading: punchInLoading } = usePunchInMutation();
  const { punchOut, loading: punchOutLoading } = usePunchOut();
  const isPunching = punchInLoading || punchOutLoading;

  // Resolve work site and project lists
  const availableWorkSites = useMemo(() => {
    return (
      workSitesData?.getActiveWorkSites?.data?.map((item) => ({
        id: String(item.workSite.id),
        name: item.workSite.name,
      })) || [{ id: "1", name: "Headquarters - New York" }]
    );
  }, [workSitesData]);

  const availableProjects = useMemo(() => {
    return (
      projectsData?.userProjects?.data?.map((item) => ({
        id: String(item.project.id),
        name: item.project.name,
      })) || [{ id: "1", name: "Nexus Core Redesign" }]
    );
  }, [projectsData]);

  // Set default selections once loaded
  useEffect(() => {
    if (!selectedWorkSiteId && availableWorkSites.length > 0) {
      setSelectedWorkSiteId(availableWorkSites[0].id);
    }
  }, [availableWorkSites, selectedWorkSiteId]);

  useEffect(() => {
    if (!selectedProjectId && availableProjects.length > 0) {
      setSelectedProjectId(availableProjects[0].id);
    }
  }, [availableProjects, selectedProjectId]);

  // ==================== CLOCK & TICKER TIMERS ====================
  useEffect(() => {
    const clockTimer = setInterval(() => setCurrentDateTime(new Date()), 1000);
    return () => clearInterval(clockTimer);
  }, []);

  // Today attendance data resolution
  const todayAttendance = todayData?.getTodayAttendance?.data;
  const punchRecordsList: any[] = useMemo(() => {
    return todayAttendance?.punchRecords || [];
  }, [todayAttendance]);

  // Find active punch record (punched in but not punched out)
  const activePunchRecord = useMemo(() => {
    return punchRecordsList.find((r) => r.punchIn && !r.punchOut);
  }, [punchRecordsList]);

  const isCheckedIn = Boolean(activePunchRecord);

  // Active session timer ticker
  useEffect(() => {
    if (!activePunchRecord?.punchIn) {
      setSessionSeconds(0);
      return;
    }

    const calcElapsed = () => {
      const punchInMs = new Date(activePunchRecord.punchIn).getTime();
      const elapsed = Math.max(0, Math.floor((Date.now() - punchInMs) / 1000));
      setSessionSeconds(elapsed);
    };

    calcElapsed();
    const ticker = setInterval(calcElapsed, 1000);
    return () => clearInterval(ticker);
  }, [activePunchRecord]);

  // 1-minute early checkout policy check
  const isEarlyCheckout = useMemo(() => {
    if (!isCheckedIn || !activePunchRecord?.punchIn) return false;
    const punchInMs = new Date(activePunchRecord.punchIn).getTime();
    return Date.now() - punchInMs < 60000;
  }, [isCheckedIn, activePunchRecord, currentDateTime]);

  // Daily work calculations
  const totalCompletedMinutes = useMemo(() => {
    return punchRecordsList
      .filter((r) => r.punchIn && r.punchOut)
      .reduce((acc, r) => {
        const inMs = new Date(r.punchIn).getTime();
        const outMs = new Date(r.punchOut).getTime();
        return acc + Math.max(0, Math.round((outMs - inMs) / 60000));
      }, 0);
  }, [punchRecordsList]);

  const liveSessionMinutes = Math.floor(sessionSeconds / 60);
  const totalWorkedMinutesToday = totalCompletedMinutes + (isCheckedIn ? liveSessionMinutes : 0);
  const scheduledMinutes = todayAttendance?.scheduleMinutes || 480; // 8 hours default
  const progressPercent = Math.min(100, Math.round((totalWorkedMinutesToday / scheduledMinutes) * 100));

  // ==================== PUNCH IN / OUT ACTIONS ====================
  const handleClockInAction = async () => {
    const siteId = Number(selectedWorkSiteId || availableWorkSites[0]?.id || 1);
    const projId = Number(selectedProjectId || availableProjects[0]?.id || 1);

    if (!siteId || !projId) {
      toast.error("Please select a work location and project to clock in.");
      return;
    }

    try {
      const res = await punchIn({
        variables: {
          punchInInput: {
            projectId: projId,
            workSiteId: siteId,
            punchInIp: "127.0.0.1",
            punchInLat: 0,
            punchInLng: 0,
            punchInDevice: "web",
          },
        },
      });

      if (res.data?.punchIn?.success || res.data?.punchIn?.statusCode === 200) {
        toast.success("Clocked in successfully! Have a great shift.");
        setSessionNote("");
        await Promise.all([refetchToday(), refetchHistory()]);
      } else {
        toast.error(res.data?.punchIn?.message || "Failed to clock in");
      }
    } catch (err: any) {
      toast.error(err?.message || "Clock-in failed. Please try again.");
    }
  };

  const handleClockOutAction = async () => {
    if (!activePunchRecord?.id) {
      toast.error("Active punch record not found");
      return;
    }

    try {
      const res = await punchOut({
        variables: {
          input: {
            punchId: Number(activePunchRecord.id),
            punchOutIp: "127.0.0.1",
            punchOutLat: 0,
            punchOutLng: 0,
            punchOutDevice: "web",
            notes: sessionNote.trim() || undefined,
          },
        },
      });

      if (res.data?.punchOut?.success || res.data?.punchOut?.statusCode === 200) {
        toast.success("Clocked out successfully! Great work today.");
        setSessionNote("");
        await Promise.all([refetchToday(), refetchHistory()]);
      } else {
        toast.error(res.data?.punchOut?.message || "Failed to clock out");
      }
    } catch (err: any) {
      toast.error(err?.message || "Clock-out failed. Please try again.");
    }
  };

  // ==================== ATTENDANCE HISTORY FILTERING ====================
  const allHistoryRecords: IAttendance[] = useMemo(() => {
    return historyData?.attendances?.data || [];
  }, [historyData]);

  const filteredHistory = useMemo(() => {
    return allHistoryRecords.filter((record) => {
      // Status filter
      if (statusFilter !== "ALL" && record.status?.toUpperCase() !== statusFilter) {
        return false;
      }

      // Date preset filter
      if (datePreset === "week") {
        const recordDate = dayjs(record.date);
        if (recordDate.isBefore(dayjs().subtract(7, "day"))) return false;
      } else if (datePreset === "month") {
        const recordDate = dayjs(record.date);
        if (recordDate.isBefore(dayjs().startOf("month"))) return false;
      }

      // Search query (project name, remarks, status)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesRemarks = record.remarks?.toLowerCase().includes(q);
        const matchesStatus = record.status?.toLowerCase().includes(q);
        const matchesProject = record.punchRecords?.some((p) =>
          p.project?.name?.toLowerCase().includes(q)
        );
        if (!matchesRemarks && !matchesStatus && !matchesProject) return false;
      }

      return true;
    });
  }, [allHistoryRecords, statusFilter, datePreset, searchQuery]);

  // KPI Calculations from History
  const historyKPIs = useMemo(() => {
    const totalDays = allHistoryRecords.length;
    const totalMinutes = allHistoryRecords.reduce((sum, r) => sum + (r.totalMinutes || 0), 0);
    const approvedCount = allHistoryRecords.filter((r) => r.status?.toLowerCase() === "approved").length;
    const avgMinutes = totalDays > 0 ? Math.round(totalMinutes / totalDays) : 0;

    return {
      totalDays,
      totalHoursStr: minutesToHoursAndMinutes(totalMinutes),
      avgHoursStr: minutesToHoursAndMinutes(avgMinutes),
      approvedPercent: totalDays > 0 ? Math.round((approvedCount / totalDays) * 100) : 100,
    };
  }, [allHistoryRecords]);

  return (
    <div className="w-full max-w-full overflow-hidden space-y-6 pb-12">
      {/* ============================================================== */}
      {/* 1. TOP HEADER & NAVIGATION */}
      {/* ============================================================== */}
      <div className="w-full bg-base-100 p-4 sm:p-5 rounded-2xl border border-base-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-base-content/60 mb-1">
            <span>Dashboard</span>
            <span>/</span>
            <span>My Activities</span>
            <span>/</span>
            <span className="text-primary font-medium">Today&apos;s Workstation</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-base-content flex items-center gap-2 truncate">
            <IoTimeOutline className="text-primary text-2xl shrink-0" />
            <span>Today&apos;s Workstation</span>
          </h1>
          <p className="text-xs text-base-content/60 mt-0.5 truncate">
            Manage your daily check-in, monitor active shift progress, and review your punch history.
          </p>
        </div>

        {/* Live Clock & Refresh Action */}
        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center pr-1">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-base-200 border border-base-300 font-mono text-xs sm:text-sm font-semibold text-base-content">
            <span
              className={`w-2 h-2 rounded-full ${
                isCheckedIn ? "bg-success animate-ping" : "bg-warning"
              }`}
            />
            <span>
              {currentDateTime.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true,
              })}
            </span>
          </div>

          <button
            onClick={() => {
              refetchToday();
              refetchHistory();
              toast.success("Attendance synced!");
            }}
            className="btn btn-outline btn-sm rounded-xl gap-1 text-xs shrink-0"
            title="Refresh Data"
          >
            <PiArrowsClockwise className="text-sm" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. TODAY'S CHECK-IN / CHECK-OUT WORKSTATION (FEATURE 1) */}
      {/* Clean original aesthetic aligned with app theme with no overflow */}
      {/* ============================================================== */}
      <div className="w-full grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Column: Clock-In Workstation Card (7 Cols) */}
        <div className="xl:col-span-7 bg-base-100 rounded-2xl p-5 sm:p-6 border border-base-200 shadow-xs flex flex-col justify-between min-w-0">
          {/* Card Top Title Bar */}
          <div className="flex items-center justify-between border-b border-base-200 pb-4 mb-5 gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`p-2.5 rounded-xl shrink-0 ${
                  isCheckedIn ? "bg-success/10 text-success" : "bg-primary/10 text-primary"
                }`}
              >
                <IoTimeOutline className="text-2xl" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-base-content truncate">
                  Check-in Workstation
                </h2>
                <p className="text-xs text-base-content/60 truncate">
                  {isCheckedIn
                    ? "Your shift is currently active and time is being recorded."
                    : "Select your project & site to begin your shift."}
                </p>
              </div>
            </div>

            {/* Shift Status Badge */}
            <span
              className={`badge gap-1.5 py-3 px-3.5 font-medium text-xs shrink-0 ${
                isCheckedIn ? "badge-success text-white shadow-xs" : "badge-neutral"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isCheckedIn ? "bg-white animate-pulse" : "bg-base-content/40"
                }`}
              />
              {isCheckedIn ? "Clocked In" : "Not Clocked In"}
            </span>
          </div>

          {/* Standard Daily Shift & Progress Box */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-base-200/60 to-base-200/20 border border-base-300 mb-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase font-bold tracking-wider text-base-content/60 mb-0.5">
                  {isCheckedIn ? "Active Session Elapsed Time" : "Standard Daily Shift"}
                </p>
                <div className="text-2xl sm:text-3xl font-black text-base-content font-mono tracking-tight flex items-baseline gap-2">
                  {isCheckedIn ? (
                    <>
                      <span>{formatDurationHMS(sessionSeconds)}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-success/20 text-success font-sans">
                        Live Ticker
                      </span>
                    </>
                  ) : (
                    <span>{Math.floor(scheduledMinutes / 60)}h 00m Target</span>
                  )}
                </div>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-xs text-base-content/60 font-medium">Shift Completion</span>
                <p className="text-base sm:text-lg font-bold text-primary">{progressPercent}%</p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-base-300 rounded-full h-3 mt-3.5 overflow-hidden shadow-inner">
              <motion.div
                className={`h-full rounded-full transition-all duration-500 ${
                  progressPercent >= 100
                    ? "bg-success"
                    : progressPercent > 50
                    ? "bg-primary"
                    : "bg-warning"
                }`}
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-xs text-base-content/60 mt-2 font-mono">
              <span>Worked Today: {minutesToHoursAndMinutes(totalWorkedMinutesToday)}</span>
              <span>Target: {minutesToHoursAndMinutes(scheduledMinutes)}</span>
            </div>
          </div>

          {/* Punch Actions Form */}
          {!isCheckedIn ? (
            /* State: NOT CLOCKED IN */
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5 min-w-0">
                  <label className="text-xs font-semibold text-base-content/70 flex items-center gap-1.5">
                    <IoLocationOutline className="text-primary shrink-0" />
                    <span>Work Site Location</span>
                    <span className="text-error">*</span>
                  </label>
                  <select
                    value={selectedWorkSiteId}
                    onChange={(e) => setSelectedWorkSiteId(e.target.value)}
                    className="select select-sm select-bordered w-full rounded-xl text-xs bg-base-100"
                  >
                    {availableWorkSites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label className="text-xs font-semibold text-base-content/70 flex items-center gap-1.5">
                    <IoBriefcaseOutline className="text-primary shrink-0" />
                    <span>Assigned Project</span>
                    <span className="text-error">*</span>
                  </label>
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="select select-sm select-bordered w-full rounded-xl text-xs bg-base-100"
                  >
                    {availableProjects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-base-content/70 flex items-center justify-between">
                  <span>Session Notes (Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={sessionNote}
                  onChange={(e) => setSessionNote(e.target.value)}
                  placeholder="Optional: Add a brief note on your goals or tasks for this session..."
                  className="textarea textarea-bordered textarea-sm w-full rounded-xl text-xs resize-none"
                />
              </div>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={handleClockInAction}
                disabled={isPunching}
                className="btn btn-primary w-full rounded-xl text-white font-semibold text-sm shadow-sm gap-2 h-11 cursor-pointer"
              >
                {isPunching ? (
                  <span className="loading loading-spinner loading-sm" />
                ) : (
                  <IoPlay className="text-lg" />
                )}
                <span>Clock In Now</span>
              </motion.button>
            </div>
          ) : (
            /* State: CLOCKED IN */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-success/10 border border-success/20 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-success truncate">
                    <PiBriefcase className="text-base shrink-0" />
                    <span>{activePunchRecord?.project?.name || "Assigned Project"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-base-content/70 truncate">
                    <PiMapPin className="text-base text-base-content/50 shrink-0" />
                    <span>{activePunchRecord?.workSite?.name || "Assigned Work Site"}</span>
                  </div>
                </div>

                <div className="text-left sm:text-right font-mono text-xs text-base-content/70 shrink-0">
                  <span className="block text-base-content/50">Checked in at:</span>
                  <span className="font-semibold text-base-content">
                    {activePunchRecord?.punchIn
                      ? dayjs(activePunchRecord.punchIn).format("hh:mm:ss A")
                      : "N/A"}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-base-content/70">
                  Checkout Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={sessionNote}
                  onChange={(e) => setSessionNote(e.target.value)}
                  placeholder="Optional: Add checkout remarks, summary of accomplished tasks, or break notes..."
                  className="textarea textarea-bordered textarea-sm w-full rounded-xl text-xs resize-none"
                />
              </div>

              <div
                className={`w-full ${isEarlyCheckout ? "tooltip tooltip-top w-full" : ""}`}
                data-tip={
                  isEarlyCheckout
                    ? "As per company policy, checkout is enabled after 1 minute of clocking in."
                    : ""
                }
              >
                <motion.button
                  whileHover={!isEarlyCheckout ? { scale: 1.01 } : {}}
                  whileTap={!isEarlyCheckout ? { scale: 0.99 } : {}}
                  onClick={handleClockOutAction}
                  disabled={isPunching || isEarlyCheckout}
                  className={`btn btn-error w-full rounded-xl text-white font-semibold text-sm shadow-sm gap-2 h-11 cursor-pointer ${
                    isEarlyCheckout ? "btn-disabled opacity-60 cursor-not-allowed" : ""
                  }`}
                >
                  {isPunching ? (
                    <span className="loading loading-spinner loading-sm" />
                  ) : (
                    <>
                      <IoPause className="text-lg" />
                      {!isEarlyCheckout && (
                        <span className="relative flex h-2 w-2 mr-1">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                        </span>
                      )}
                      <span>
                        {isEarlyCheckout ? "Clock Out (Wait 1 min)" : "Clock Out"}
                      </span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Today's Shift Metrics & Punch Log (5 Cols) */}
        <div className="xl:col-span-5 flex flex-col gap-4 min-w-0">
          {/* 4 Mini KPI Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-base-100 border border-base-200 shadow-xs min-w-0">
              <span className="text-xs text-base-content/60 font-medium block truncate">
                Logged Today
              </span>
              <p className="text-lg font-bold text-base-content font-mono mt-0.5 truncate">
                {minutesToHoursAndMinutes(totalWorkedMinutesToday)}
              </p>
              <span className="text-[11px] text-success font-medium block truncate">
                {isCheckedIn ? "Shift in progress" : "Shift paused/done"}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-base-100 border border-base-200 shadow-xs min-w-0">
              <span className="text-xs text-base-content/60 font-medium block truncate">
                Shift Target
              </span>
              <p className="text-lg font-bold text-base-content font-mono mt-0.5 truncate">
                {minutesToHoursAndMinutes(scheduledMinutes)}
              </p>
              <span className="text-[11px] text-base-content/60 block truncate">
                Standard Schedule
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-base-100 border border-base-200 shadow-xs min-w-0">
              <span className="text-xs text-base-content/60 font-medium block truncate">
                Remaining
              </span>
              <p className="text-lg font-bold text-base-content font-mono mt-0.5 truncate">
                {minutesToHoursAndMinutes(Math.max(0, scheduledMinutes - totalWorkedMinutesToday))}
              </p>
              <span className="text-[11px] text-base-content/60 block truncate">
                To 8h Goal
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-base-100 border border-base-200 shadow-xs min-w-0">
              <span className="text-xs text-base-content/60 font-medium block truncate">
                Punch Sessions
              </span>
              <p className="text-lg font-bold text-base-content font-mono mt-0.5 truncate">
                {punchRecordsList.length}
              </p>
              <span className="text-[11px] text-primary font-medium block truncate">
                Today&apos;s Punches
              </span>
            </div>
          </div>

          {/* Today's Punch History Timeline */}
          <div className="bg-base-100 rounded-2xl p-4 sm:p-5 border border-base-200 shadow-xs flex-1 flex flex-col min-w-0">
            <h3 className="text-xs font-bold text-base-content uppercase tracking-wider flex items-center justify-between mb-3">
              <span>Today&apos;s Punch Activity</span>
              <span className="text-[11px] text-base-content/50 font-normal font-sans">
                {customFormatDate(new Date())}
              </span>
            </h3>

            {punchRecordsList.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-base-content/50 border border-dashed border-base-300 rounded-xl">
                <PiClock className="text-3xl mb-1.5 opacity-40" />
                <p className="text-xs font-medium">No punch sessions recorded today yet.</p>
                <p className="text-[11px] text-base-content/40 mt-0.5">
                  Click &quot;Clock In Now&quot; to begin your first punch.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 overflow-y-auto max-h-[220px] pr-1">
                {punchRecordsList.map((punch: any, idx: number) => {
                  const isActive = punch.punchIn && !punch.punchOut;
                  return (
                    <div
                      key={punch.id || idx}
                      className={`p-2.5 rounded-xl border text-xs transition-all ${
                        isActive
                          ? "bg-success/10 border-success/30 shadow-xs"
                          : "bg-base-200/50 border-base-300/60"
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold mb-1">
                        <span className="flex items-center gap-1.5 text-base-content">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive ? "bg-success animate-ping" : "bg-primary"
                            }`}
                          />
                          Session #{idx + 1}
                          {isActive && (
                            <span className="badge badge-success badge-xs text-white">Active</span>
                          )}
                        </span>
                        <span className="text-base-content/60 font-mono text-[11px]">
                          {punch.workMinutes
                            ? `${punch.workMinutes}m`
                            : isActive
                            ? formatDurationHMS(sessionSeconds)
                            : "0m"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-base-content/70 mt-1 font-mono text-[11px]">
                        <span>In: {dayjs(punch.punchIn).format("hh:mm A")}</span>
                        <span>
                          Out:{" "}
                          {punch.punchOut
                            ? dayjs(punch.punchOut).format("hh:mm A")
                            : "In Progress..."}
                        </span>
                      </div>

                      {punch.project?.name && (
                        <div className="mt-1 text-[11px] text-primary truncate">
                          Project: {punch.project.name}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. CHECK IN / CHECK OUT HISTORY (FEATURE 2) */}
      {/* ============================================================== */}
      <div className="w-full bg-base-100 rounded-2xl border border-base-200 shadow-xs p-5 sm:p-6 space-y-6">
        {/* History Header & KPI Counters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-base-200 pb-5">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-base-content flex items-center gap-2">
              <PiCalendar className="text-primary text-2xl shrink-0" />
              <span>Check-In &amp; Check-Out History</span>
            </h2>
            <p className="text-xs text-base-content/60 mt-0.5 truncate">
              Review your historical check-in/out records, work durations, and supervisor approvals.
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            <div className="px-3 py-2 rounded-xl bg-base-200/70 border border-base-300">
              <span className="text-[11px] text-base-content/60 block">Days Logged</span>
              <span className="text-sm sm:text-base font-bold text-base-content font-mono">
                {historyKPIs.totalDays} Days
              </span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-base-200/70 border border-base-300">
              <span className="text-[11px] text-base-content/60 block">Total Work Time</span>
              <span className="text-sm sm:text-base font-bold text-primary font-mono">
                {historyKPIs.totalHoursStr}
              </span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-base-200/70 border border-base-300">
              <span className="text-[11px] text-base-content/60 block">Daily Average</span>
              <span className="text-sm sm:text-base font-bold text-base-content font-mono">
                {historyKPIs.avgHoursStr}
              </span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-base-200/70 border border-base-300">
              <span className="text-[11px] text-base-content/60 block">Approval Rate</span>
              <span className="text-sm sm:text-base font-bold text-success font-mono">
                {historyKPIs.approvedPercent}%
              </span>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search box */}
          <div className="relative flex-1 max-w-sm min-w-0">
            <PiMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40 text-base" />
            <input
              type="text"
              placeholder="Search by project, status or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input input-bordered input-sm rounded-xl pl-9 w-full text-xs"
            />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Date Presets */}
            <div className="join">
              <button
                onClick={() => setDatePreset("all")}
                className={`join-item btn btn-xs ${
                  datePreset === "all" ? "btn-primary text-white" : "btn-ghost"
                }`}
              >
                All Time
              </button>
              <button
                onClick={() => setDatePreset("week")}
                className={`join-item btn btn-xs ${
                  datePreset === "week" ? "btn-primary text-white" : "btn-ghost"
                }`}
              >
                Last 7 Days
              </button>
              <button
                onClick={() => setDatePreset("month")}
                className={`join-item btn btn-xs ${
                  datePreset === "month" ? "btn-primary text-white" : "btn-ghost"
                }`}
              >
                This Month
              </button>
            </div>

            {/* Status Dropdown */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select select-bordered select-xs rounded-lg text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>

        {/* History Table */}
        <div className="w-full overflow-x-auto rounded-xl border border-base-200">
          <table className="table table-sm w-full">
            <thead className="bg-base-200/80 text-base-content/70 text-xs">
              <tr>
                <th className="whitespace-nowrap">Date &amp; Day</th>
                <th className="whitespace-nowrap">Check-In</th>
                <th className="whitespace-nowrap">Check-Out</th>
                <th className="whitespace-nowrap">Duration Logged</th>
                <th className="whitespace-nowrap">Schedule Target</th>
                <th className="whitespace-nowrap">Primary Project</th>
                <th className="whitespace-nowrap">Status</th>
                <th className="text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-base-200">
              {historyLoading ? (
                <tr>
                  <td colSpan={8} className="text-center py-10">
                    <span className="loading loading-spinner loading-md text-primary" />
                    <p className="text-xs text-base-content/60 mt-2">Loading attendance records...</p>
                  </td>
                </tr>
              ) : filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-base-content/50">
                    <PiCalendar className="text-4xl mx-auto mb-2 opacity-30" />
                    <p className="font-semibold text-sm">No attendance records found</p>
                    <p className="text-xs text-base-content/40 mt-1">
                      Try resetting your search query or filters.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item: IAttendance) => {
                  const punches = item.punchRecords || [];
                  const firstIn = punches[0]?.punchIn;
                  const lastPunch = punches[punches.length - 1];
                  const lastOut = lastPunch?.punchOut;
                  const primaryProject = punches[0]?.project?.name || "General Work";

                  return (
                    <tr key={item.id} className="hover:bg-base-200/40 transition-colors">
                      {/* Date & Day */}
                      <td className="font-medium whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <PiCalendar className="text-primary text-base shrink-0" />
                          <div>
                            <p className="font-semibold text-base-content">
                              {dayjs(item.date).format("MMM DD, YYYY")}
                            </p>
                            <span className="text-[11px] text-base-content/50">
                              {dayjs(item.date).format("dddd")}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Check-In */}
                      <td className="font-mono text-base-content whitespace-nowrap">
                        {firstIn ? (
                          <span className="text-success font-medium">
                            {dayjs(firstIn).format("hh:mm A")}
                          </span>
                        ) : (
                          <span className="text-base-content/40">--:--</span>
                        )}
                      </td>

                      {/* Check-Out */}
                      <td className="font-mono text-base-content whitespace-nowrap">
                        {lastOut ? (
                          <span className="text-error font-medium">
                            {dayjs(lastOut).format("hh:mm A")}
                          </span>
                        ) : punches.some((p) => p.punchIn && !p.punchOut) ? (
                          <span className="badge badge-success badge-xs text-white">Active</span>
                        ) : (
                          <span className="text-base-content/40">--:--</span>
                        )}
                      </td>

                      {/* Duration Logged */}
                      <td className="font-mono whitespace-nowrap">
                        <span className="font-bold text-base-content">
                          {minutesToHoursAndMinutes(item.totalMinutes || 0)}
                        </span>
                        {item.breakMinutes ? (
                          <span className="text-[10px] text-base-content/50 block">
                            Break: {item.breakMinutes}m
                          </span>
                        ) : null}
                      </td>

                      {/* Schedule Target */}
                      <td className="font-mono text-base-content/70 whitespace-nowrap">
                        {minutesToHoursAndMinutes(item.scheduleMinutes || 480)}
                      </td>

                      {/* Project */}
                      <td className="whitespace-nowrap">
                        <span className="badge badge-outline badge-sm text-[11px] font-medium max-w-[150px] truncate">
                          {primaryProject}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="whitespace-nowrap">
                        <AttendanceStatusBadge status={item.status} />
                      </td>

                      {/* Actions */}
                      <td className="text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            setSelectedAttendanceForModal(item);
                            setIsRecordModalOpen(true);
                          }}
                          className="btn btn-ghost btn-xs rounded-lg gap-1 text-primary hover:bg-primary/10"
                        >
                          <PiEye className="text-sm" />
                          <span>Punches ({punches.length})</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attendance Punch Records Modal */}
      <AttendanceRecord
        attendance={selectedAttendanceForModal}
        isOpen={isRecordModalOpen}
        onClose={() => {
          setIsRecordModalOpen(false);
          setSelectedAttendanceForModal(null);
        }}
      />
    </div>
  );
}
