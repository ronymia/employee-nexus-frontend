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
import CustomForm from "@/components/form/CustomForm";
import EmployeeProjectSelect from "@/components/input-fields/EmployeeProjectSelect";
import EmployeeWorkSiteSelect from "@/components/input-fields/EmployeeWorkSiteSelect";
import CustomTextareaField from "@/components/form/input/CustomTextareaField";
import {
  usePunchInMutation,
  usePunchOut,
} from "@/graphql/punchIn-punchOut.api";
import { GET_ATTENDANCES } from "@/graphql/attendance.api";
import { IAttendance } from "@/types/attendance.type";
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

// ==================== ANIMATION VARIANTS ====================
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.25, ease: "easeOut" as const },
  },
};

// ==================== HELPERS ====================
function formatDurationHMS(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
    2,
    "0",
  )}:${String(seconds).padStart(2, "0")}`;
}

// ==================== COMPONENT ====================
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

  // ==================== GRAPHQL HOOKS ====================
  const { data: todayData, refetch: refetchToday } = useQuery<any>(
    GET_TODAY_ATTENDANCE,
    {
      fetchPolicy: "network-only",
    },
  );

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

  const { punchIn, loading: punchInLoading } = usePunchInMutation();
  const { punchOut, loading: punchOutLoading } = usePunchOut();
  const isPunching = punchInLoading || punchOutLoading;

  // ==================== CLOCK & TICKER TIMERS ====================
  useEffect(() => {
    const clockTimer = setInterval(() => setCurrentDateTime(new Date()), 1000);
    return () => clearInterval(clockTimer);
  }, []);

  const todayAttendance = todayData?.getTodayAttendance?.data;
  const punchRecordsList: any[] = useMemo(() => {
    return todayAttendance?.punchRecords || [];
  }, [todayAttendance]);

  const activePunchRecord = useMemo(() => {
    return punchRecordsList.find((r) => r.punchIn && !r.punchOut);
  }, [punchRecordsList]);

  const isCheckedIn = Boolean(activePunchRecord);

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
  const totalWorkedMinutesToday =
    totalCompletedMinutes + (isCheckedIn ? liveSessionMinutes : 0);
  const scheduledMinutes = todayAttendance?.scheduleMinutes || 480;
  const remainingMinutes = Math.max(
    0,
    scheduledMinutes - totalWorkedMinutesToday,
  );
  const progressPercent = Math.min(
    100,
    Math.round((totalWorkedMinutesToday / scheduledMinutes) * 100),
  );

  // ==================== PUNCH IN / OUT HANDLERS ====================
  const handleClockInAction = async (formData: any) => {
    if (!formData.work_location || !formData.project_id) {
      toast.error("Please select both a Work Site and a Project to clock in.");
      return;
    }

    try {
      const res = await punchIn({
        variables: {
          punchInInput: {
            projectId: Number(formData.project_id),
            workSiteId: Number(formData.work_location),
            punchInIp: "127.0.0.1",
            punchInLat: 0,
            punchInLng: 0,
            punchInDevice: "web",
          },
        },
      });

      if (res.data?.punchIn?.success || res.data?.punchIn?.statusCode === 200) {
        toast.success("Clocked in successfully! Have a great shift.");
        await Promise.all([refetchToday(), refetchHistory()]);
      } else {
        toast.error(res.data?.punchIn?.message || "Failed to clock in");
      }
    } catch (err: any) {
      toast.error(err?.message || "Clock-in failed. Please try again.");
    }
  };

  const handleClockOutAction = async (formData: any) => {
    if (!activePunchRecord?.id) {
      toast.error("Active punch record not found");
      return;
    }

    if (!formData.note || !formData.note.trim()) {
      toast.error("Checkout note is required to clock out.");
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
            notes: formData.note.trim(),
          },
        },
      });

      if (
        res.data?.punchOut?.success ||
        res.data?.punchOut?.statusCode === 200
      ) {
        toast.success("Clocked out successfully! Great work today.");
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
      if (
        statusFilter !== "ALL" &&
        record.status?.toUpperCase() !== statusFilter
      ) {
        return false;
      }

      if (datePreset === "week") {
        const recordDate = dayjs(record.date);
        if (recordDate.isBefore(dayjs().subtract(7, "day"))) return false;
      } else if (datePreset === "month") {
        const recordDate = dayjs(record.date);
        if (recordDate.isBefore(dayjs().startOf("month"))) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesRemarks = record.remarks?.toLowerCase().includes(q);
        const matchesStatus = record.status?.toLowerCase().includes(q);
        const matchesProject = record.punchRecords?.some((p) =>
          p.project?.name?.toLowerCase().includes(q),
        );
        if (!matchesRemarks && !matchesStatus && !matchesProject) return false;
      }

      return true;
    });
  }, [allHistoryRecords, statusFilter, datePreset, searchQuery]);

  const historyKPIs = useMemo(() => {
    const totalDays = allHistoryRecords.length;
    const totalMinutes = allHistoryRecords.reduce(
      (sum, r) => sum + (r.totalMinutes || 0),
      0,
    );
    const approvedCount = allHistoryRecords.filter(
      (r) => r.status?.toLowerCase() === "approved",
    ).length;
    const avgMinutes =
      totalDays > 0 ? Math.round(totalMinutes / totalDays) : 0;

    return {
      totalDays,
      totalHoursStr: minutesToHoursAndMinutes(totalMinutes),
      avgHoursStr: minutesToHoursAndMinutes(avgMinutes),
      approvedPercent:
        totalDays > 0 ? Math.round((approvedCount / totalDays) * 100) : 100,
    };
  }, [allHistoryRecords]);

  const formattedClock = currentDateTime.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  // ==================== RENDER ====================
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-full bg-base-200/70 rounded-2xl p-3 sm:p-5 space-y-5 pb-10"
    >
      {/* ==================== 1. UNIFIED COMMAND HEADER ==================== */}
      <motion.section
        variants={cardVariants}
        className="w-full bg-base-300 border border-base-content/10 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="min-w-0">
          <div className="text-[11px] text-base-content/60 mb-1 truncate">
            Dashboard / My Activities /{" "}
            <span className="text-primary font-medium">
              Today&apos;s Workstation
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5">
            <h1 className="text-lg sm:text-xl font-bold text-base-content whitespace-nowrap">
              Today&apos;s Workstation
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                isCheckedIn
                  ? "bg-success/15 text-success"
                  : "bg-base-content/10 text-base-content/70"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isCheckedIn ? "bg-success animate-pulse" : "bg-base-content/40"
                }`}
              />
              {isCheckedIn ? "Clocked In" : "Not Clocked In"}
            </span>
          </div>
        </div>

        {/* SHIFT SUMMARY + LIVE CLOCK + REFRESH */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 text-xs shrink-0">
          {/* Mobile 3-Column KPI Grid */}
          <div className="grid grid-cols-3 divide-x divide-base-content/10 rounded-xl bg-base-200 border border-base-content/10 py-2 text-center sm:hidden">
            <div className="px-2">
              <div className="text-[10px] uppercase tracking-wide text-base-content/60">
                Logged
              </div>
              <div className="font-mono font-bold text-base-content mt-0.5 whitespace-nowrap">
                {minutesToHoursAndMinutes(totalWorkedMinutesToday)}
              </div>
            </div>
            <div className="px-2">
              <div className="text-[10px] uppercase tracking-wide text-base-content/60">
                Remaining
              </div>
              <div className="font-mono font-bold text-base-content mt-0.5 whitespace-nowrap">
                {minutesToHoursAndMinutes(remainingMinutes)}
              </div>
            </div>
            <div className="px-2">
              <div className="text-[10px] uppercase tracking-wide text-base-content/60">
                Target
              </div>
              <div className="font-mono font-bold text-base-content mt-0.5 whitespace-nowrap">
                {minutesToHoursAndMinutes(scheduledMinutes)}
              </div>
            </div>
          </div>

          {/* Desktop Inline KPI Strip */}
          <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-base-200 border border-base-content/10 whitespace-nowrap">
            <div>
              <span className="text-base-content/60">Logged:</span>{" "}
              <strong className="font-mono text-base-content">
                {minutesToHoursAndMinutes(totalWorkedMinutesToday)}
              </strong>
            </div>
            <span className="text-base-content/20">|</span>
            <div>
              <span className="text-base-content/60">Remaining:</span>{" "}
              <strong className="font-mono text-base-content">
                {minutesToHoursAndMinutes(remainingMinutes)}
              </strong>
            </div>
            <span className="text-base-content/20">|</span>
            <div>
              <span className="text-base-content/60">Target:</span>{" "}
              <strong className="font-mono text-base-content">
                {minutesToHoursAndMinutes(scheduledMinutes)}
              </strong>
            </div>
          </div>

          {/* Live Clock & Sync */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex-1 sm:flex-none text-center px-3 py-2 sm:py-1.5 rounded-xl bg-base-200 border border-base-content/10 font-mono font-semibold text-base-content whitespace-nowrap">
              {formattedClock}
            </div>
            <button
              type="button"
              onClick={() => {
                refetchToday();
                refetchHistory();
                toast.success("Attendance synced!");
              }}
              className="px-3.5 py-2 sm:py-1.5 rounded-xl border border-base-content/20 bg-base-300 hover:bg-base-200 text-base-content font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              title="Refresh Data"
            >
              <PiArrowsClockwise className="text-sm shrink-0" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </motion.section>

      {/* ==================== 2. COMMAND SPLIT WORKSTATION ==================== */}
      <motion.section
        variants={cardVariants}
        className="w-full grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch"
      >
        {/* LEFT: SHIFT CONTROL CARD (7 COLS) */}
        <div className="xl:col-span-7 bg-base-300 border border-base-content/10 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between gap-4 sm:gap-5 min-w-0">
          {/* LIVE TIMER & SHIFT PROGRESS */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-base-content/10">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-base-content/60">
                {isCheckedIn ? "Active Session Elapsed" : "Ready to Start Shift"}
              </div>
              <div className="flex items-center gap-2.5 mt-1">
                <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-base-content whitespace-nowrap">
                  {isCheckedIn ? formatDurationHMS(sessionSeconds) : "00:00:00"}
                </span>
                {isCheckedIn ? (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-success/15 text-success whitespace-nowrap">
                    Live
                  </span>
                ) : null}
              </div>
            </div>

            <div className="w-full sm:w-56 space-y-1.5">
              <div className="flex items-center justify-between text-xs whitespace-nowrap">
                <span className="text-base-content/60 font-medium">
                  Shift Progress
                </span>
                <span className="font-bold text-primary">
                  {progressPercent}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-base-200 overflow-hidden">
                <motion.div
                  className={`h-full rounded-full transition-colors duration-300 ${
                    progressPercent >= 100
                      ? "bg-success"
                      : isCheckedIn
                        ? "bg-primary"
                        : "bg-base-content/20"
                  }`}
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-base-content/60 font-mono whitespace-nowrap">
                <span>
                  {minutesToHoursAndMinutes(totalWorkedMinutesToday)} worked
                </span>
                <span>{minutesToHoursAndMinutes(scheduledMinutes)} goal</span>
              </div>
            </div>
          </div>

          {/* PUNCH IN / PUNCH OUT CONTROLS */}
          {!isCheckedIn ? (
            <CustomForm
              submitHandler={handleClockInAction}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5 min-w-0">
                  <label className="text-xs font-semibold text-base-content/80 flex items-center gap-1.5">
                    <IoLocationOutline className="text-primary shrink-0" />
                    <span>Work Site Location</span>
                    <span className="text-error">*</span>
                  </label>
                  <EmployeeWorkSiteSelect
                    dataAuto="work_location_select"
                    name="work_location"
                    label=""
                    required={true}
                    placeholder="Select Work Site"
                    query={{ userId: Number(user?.id) }}
                  />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label className="text-xs font-semibold text-base-content/80 flex items-center gap-1.5">
                    <IoBriefcaseOutline className="text-primary shrink-0" />
                    <span>Assigned Project</span>
                    <span className="text-error">*</span>
                  </label>
                  <EmployeeProjectSelect
                    dataAuto="project_select"
                    name="project_id"
                    label=""
                    required={true}
                    placeholder="Select Project"
                    query={{ userId: Number(user?.id) }}
                  />
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.005 }}
                whileTap={{ scale: 0.995 }}
                type="submit"
                disabled={isPunching}
                className="btn btn-primary w-full rounded-xl text-white font-semibold text-sm shadow-xs gap-2 h-11 cursor-pointer"
              >
                {isPunching ? (
                  <span className="loading loading-spinner loading-sm" />
                ) : (
                  <IoPlay className="text-base shrink-0" />
                )}
                <span>Clock In Now</span>
              </motion.button>
            </CustomForm>
          ) : (
            <CustomForm
              submitHandler={handleClockOutAction}
              className="space-y-4"
            >
              <div className="rounded-xl bg-success/10 border border-success/25 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-success min-w-0">
                    <PiBriefcase className="text-sm shrink-0" />
                    <span className="truncate">
                      {activePunchRecord?.project?.name || "Assigned Project"}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-base-content/70 min-w-0">
                    <PiMapPin className="text-sm text-base-content/50 shrink-0" />
                    <span className="truncate">
                      {activePunchRecord?.workSite?.name ||
                        "Assigned Work Site"}
                    </span>
                  </span>
                </div>
                <div className="font-mono text-[11px] text-base-content/70 shrink-0">
                  Checked in:{" "}
                  <strong className="text-base-content">
                    {activePunchRecord?.punchIn
                      ? dayjs(activePunchRecord.punchIn).format("hh:mm:ss A")
                      : "N/A"}
                  </strong>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-base-content/80 flex items-center gap-1">
                    <span>Checkout Notes</span>
                    <span className="text-error">*</span>
                  </label>
                  <span className="text-[11px] text-base-content/55">
                    Required before clock out
                  </span>
                </div>
                <CustomTextareaField
                  dataAuto="checkout_note_textarea"
                  name="note"
                  placeholder="Add checkout remarks, completed tasks, or handoff notes..."
                  rows={2}
                  required={true}
                />
              </div>

              <div
                className={`w-full ${
                  isEarlyCheckout ? "tooltip tooltip-top" : ""
                }`}
                data-tip={
                  isEarlyCheckout
                    ? "As per company policy, checkout is enabled after 1 minute of clocking in."
                    : ""
                }
              >
                <motion.button
                  whileHover={!isEarlyCheckout ? { scale: 1.005 } : {}}
                  whileTap={!isEarlyCheckout ? { scale: 0.995 } : {}}
                  type="submit"
                  disabled={isPunching || isEarlyCheckout}
                  className={`btn btn-error w-full rounded-xl text-white font-semibold text-sm shadow-xs gap-2 h-11 cursor-pointer ${
                    isEarlyCheckout
                      ? "btn-disabled opacity-60 cursor-not-allowed"
                      : ""
                  }`}
                >
                  {isPunching ? (
                    <span className="loading loading-spinner loading-sm" />
                  ) : (
                    <>
                      <IoPause className="text-base shrink-0" />
                      {!isEarlyCheckout ? (
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                        </span>
                      ) : null}
                      <span>
                        {isEarlyCheckout
                          ? "Clock Out (Wait 1 min)"
                          : "Clock Out"}
                      </span>
                    </>
                  )}
                </motion.button>
              </div>
            </CustomForm>
          )}
        </div>

        {/* RIGHT: TODAY'S PUNCH TIMELINE (5 COLS) */}
        <div className="xl:col-span-5 bg-base-300 border border-base-content/10 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-base-content/10 gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-base-content truncate">
                  Today&apos;s Punch Timeline
                </h2>
                <p className="text-[11px] text-base-content/60 truncate">
                  {punchRecordsList.length}{" "}
                  {punchRecordsList.length === 1 ? "session" : "sessions"}{" "}
                  &middot; {customFormatDate(new Date())}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[11px] font-semibold whitespace-nowrap shrink-0">
                {punchRecordsList.length}{" "}
                {punchRecordsList.length === 1 ? "Punch" : "Punches"}
              </span>
            </div>

            {punchRecordsList.length === 0 ? (
              <div className="border border-dashed border-base-content/20 rounded-xl p-6 text-center text-base-content/60 bg-base-200/60">
                <div className="w-9 h-9 rounded-full bg-base-300 mx-auto flex items-center justify-center mb-2 text-base-content/40 border border-base-content/10">
                  <PiClock className="text-lg" />
                </div>
                <p className="text-xs font-medium text-base-content/80">
                  No punch sessions recorded today yet.
                </p>
                <p className="text-[11px] text-base-content/50 mt-0.5">
                  Select a work site and project to begin your first punch.
                </p>
              </div>
            ) : (
              <div className="relative pl-5 space-y-3 overflow-y-auto max-h-[250px] pr-1 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-base-content/15">
                {punchRecordsList.map((punch: any, idx: number) => {
                  const isActive = punch.punchIn && !punch.punchOut;
                  return (
                    <div
                      key={punch.id || idx}
                      className={`relative rounded-xl border p-3 text-xs transition-colors ${
                        isActive
                          ? "bg-success/10 border-success/30"
                          : "bg-base-200/70 border-base-content/10"
                      }`}
                    >
                      <span
                        className={`absolute -left-[18px] top-3.5 w-2.5 h-2.5 rounded-full ring-4 ring-base-300 ${
                          isActive ? "bg-success" : "bg-primary"
                        }`}
                      />
                      <div className="flex items-center justify-between gap-2 font-semibold">
                        <span className="flex items-center gap-2 text-base-content">
                          <span>Session #{idx + 1}</span>
                          {isActive ? (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-success text-white">
                              Active
                            </span>
                          ) : null}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            isActive ? "text-success" : "text-base-content/70"
                          }`}
                        >
                          {punch.workMinutes
                            ? `${punch.workMinutes}m`
                            : isActive
                              ? formatDurationHMS(sessionSeconds)
                              : "0m"}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-base-content/70 font-mono">
                        <span>In: {dayjs(punch.punchIn).format("hh:mm A")}</span>
                        <span>
                          Out:{" "}
                          {punch.punchOut
                            ? dayjs(punch.punchOut).format("hh:mm A")
                            : "In Progress..."}
                        </span>
                      </div>

                      {punch.project?.name || punch.workSite?.name ? (
                        <div className="mt-1.5 text-[11px] text-primary font-medium truncate">
                          {punch.project?.name || "General Work"}
                          {punch.workSite?.name
                            ? ` · ${punch.workSite.name}`
                            : ""}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-base-content/10 flex items-center justify-between gap-2 text-[11px] text-base-content/60">
            <span className="truncate">
              Schedule: Standard ({minutesToHoursAndMinutes(scheduledMinutes)})
            </span>
            <span className="shrink-0">Web Check-In</span>
          </div>
        </div>
      </motion.section>

      {/* ==================== 3. CHECK-IN & CHECK-OUT HISTORY ==================== */}
      <motion.section
        variants={cardVariants}
        className="w-full bg-base-300 border border-base-content/10 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
      >
        {/* HISTORY HEADER & KPI PILLS */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-base-content/10">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-base-content flex items-center gap-2">
              <PiCalendar className="text-primary text-lg shrink-0" />
              <span>Check-In &amp; Check-Out History</span>
            </h2>
            <p className="text-xs text-base-content/60 mt-0.5">
              Review your historical check-in/out records, work durations, and
              supervisor approvals.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 text-xs shrink-0">
            <span className="px-2.5 py-1.5 rounded-lg bg-base-200 border border-base-content/10 whitespace-nowrap">
              <span className="text-base-content/60">Logged:</span>{" "}
              <strong className="font-mono">{historyKPIs.totalDays} Days</strong>
            </span>
            <span className="px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-primary whitespace-nowrap">
              <span>Total:</span>{" "}
              <strong className="font-mono">{historyKPIs.totalHoursStr}</strong>
            </span>
            <span className="px-2.5 py-1.5 rounded-lg bg-base-200 border border-base-content/10 whitespace-nowrap">
              <span className="text-base-content/60">Avg:</span>{" "}
              <strong className="font-mono">{historyKPIs.avgHoursStr}</strong>
            </span>
            <span className="px-2.5 py-1.5 rounded-lg bg-success/10 border border-success/20 text-success whitespace-nowrap">
              <span>Approved:</span>{" "}
              <strong className="font-mono">
                {historyKPIs.approvedPercent}%
              </strong>
            </span>
          </div>
        </div>

        {/* FILTER & SEARCH BAR */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 w-full sm:max-w-xs min-w-0">
            <PiMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40 text-sm" />
            <input
              type="text"
              placeholder="Search by project, status or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input input-bordered input-sm rounded-xl pl-8 w-full text-xs bg-base-300"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
            <div className="join border border-base-content/10 rounded-lg bg-base-200 p-0.5">
              <button
                type="button"
                onClick={() => setDatePreset("all")}
                className={`join-item btn btn-xs border-none ${
                  datePreset === "all"
                    ? "bg-base-300 text-base-content shadow-xs"
                    : "btn-ghost text-base-content/60"
                }`}
              >
                All Time
              </button>
              <button
                type="button"
                onClick={() => setDatePreset("week")}
                className={`join-item btn btn-xs border-none ${
                  datePreset === "week"
                    ? "bg-base-300 text-base-content shadow-xs"
                    : "btn-ghost text-base-content/60"
                }`}
              >
                Last 7 Days
              </button>
              <button
                type="button"
                onClick={() => setDatePreset("month")}
                className={`join-item btn btn-xs border-none ${
                  datePreset === "month"
                    ? "bg-base-300 text-base-content shadow-xs"
                    : "btn-ghost text-base-content/60"
                }`}
              >
                This Month
              </button>
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select select-bordered select-xs rounded-lg text-xs bg-base-300"
            >
              <option value="ALL">All Statuses</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>

        {/* MOBILE CARD LIST (< MD) */}
        <div className="md:hidden space-y-2.5">
          {historyLoading ? (
            <div className="text-center py-10">
              <span className="loading loading-spinner loading-md text-primary" />
              <p className="text-xs text-base-content/60 mt-2">
                Loading attendance records...
              </p>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="text-center py-10 text-base-content/50 border border-dashed border-base-content/15 rounded-xl">
              <PiCalendar className="text-3xl mx-auto mb-2 opacity-40" />
              <p className="font-semibold text-sm">
                No attendance records found
              </p>
              <p className="text-xs text-base-content/45 mt-1">
                Try resetting your search query or filters.
              </p>
            </div>
          ) : (
            filteredHistory.map((item: IAttendance) => {
              const punches = item.punchRecords || [];
              const firstIn = punches[0]?.punchIn;
              const lastOut = punches[punches.length - 1]?.punchOut;
              const hasActivePunch = punches.some(
                (p) => p.punchIn && !p.punchOut,
              );
              const primaryProject =
                punches[0]?.project?.name || "General Work";

              return (
                <div
                  key={item.id}
                  className="border border-base-content/10 rounded-xl p-3 space-y-2 text-xs bg-base-300"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-base-content">
                        {dayjs(item.date).format("MMM DD, YYYY")}
                      </div>
                      <div className="text-[11px] text-base-content/55">
                        {dayjs(item.date).format("dddd")}
                      </div>
                    </div>
                    <AttendanceStatusBadge status={item.status} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-base-content/70">
                    <span>
                      In:{" "}
                      <strong className="text-success">
                        {firstIn ? dayjs(firstIn).format("hh:mm A") : "--:--"}
                      </strong>
                    </span>
                    <span>
                      Out:{" "}
                      <strong
                        className={
                          lastOut
                            ? "text-error"
                            : hasActivePunch
                              ? "text-success"
                              : "text-base-content/50"
                        }
                      >
                        {lastOut
                          ? dayjs(lastOut).format("hh:mm A")
                          : hasActivePunch
                            ? "Active"
                            : "--:--"}
                      </strong>
                    </span>
                    <span>
                      <strong className="text-base-content">
                        {minutesToHoursAndMinutes(item.totalMinutes || 0)}
                      </strong>{" "}
                      / {minutesToHoursAndMinutes(item.scheduleMinutes || 480)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-base-content/10">
                    <span className="text-[11px] text-base-content/75 truncate">
                      {primaryProject}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAttendanceForModal(item);
                        setIsRecordModalOpen(true);
                      }}
                      className="btn btn-ghost btn-xs rounded-lg gap-1 text-primary hover:bg-primary/10 shrink-0"
                    >
                      <PiEye className="text-sm shrink-0" />
                      <span>Punches ({punches.length})</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* DESKTOP HISTORY TABLE (>= MD) */}
        <div className="hidden md:block w-full overflow-x-auto rounded-xl border border-base-content/10">
          <table className="table table-sm w-full">
            <thead className="bg-base-200 text-base-content/70 text-xs">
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
            <tbody className="text-xs divide-y divide-base-content/10">
              {historyLoading ? (
                <tr>
                  <td colSpan={8} className="text-center py-10">
                    <span className="loading loading-spinner loading-md text-primary" />
                    <p className="text-xs text-base-content/60 mt-2">
                      Loading attendance records...
                    </p>
                  </td>
                </tr>
              ) : filteredHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-12 text-base-content/50"
                  >
                    <PiCalendar className="text-4xl mx-auto mb-2 opacity-30" />
                    <p className="font-semibold text-sm">
                      No attendance records found
                    </p>
                    <p className="text-xs text-base-content/40 mt-1">
                      Try resetting your search query or filters.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item: IAttendance) => {
                  const punches = item.punchRecords || [];
                  const firstIn = punches[0]?.punchIn;
                  const lastOut = punches[punches.length - 1]?.punchOut;
                  const primaryProject =
                    punches[0]?.project?.name || "General Work";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-base-200/50 transition-colors"
                    >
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

                      <td className="font-mono text-base-content whitespace-nowrap">
                        {firstIn ? (
                          <span className="text-success font-medium">
                            {dayjs(firstIn).format("hh:mm A")}
                          </span>
                        ) : (
                          <span className="text-base-content/40">--:--</span>
                        )}
                      </td>

                      <td className="font-mono text-base-content whitespace-nowrap">
                        {lastOut ? (
                          <span className="text-error font-medium">
                            {dayjs(lastOut).format("hh:mm A")}
                          </span>
                        ) : punches.some((p) => p.punchIn && !p.punchOut) ? (
                          <span className="badge badge-success badge-xs text-white">
                            Active
                          </span>
                        ) : (
                          <span className="text-base-content/40">--:--</span>
                        )}
                      </td>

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

                      <td className="font-mono text-base-content/70 whitespace-nowrap">
                        {minutesToHoursAndMinutes(item.scheduleMinutes || 480)}
                      </td>

                      <td className="whitespace-nowrap">
                        <span className="badge badge-outline badge-sm text-[11px] font-medium max-w-[160px] truncate">
                          {primaryProject}
                        </span>
                      </td>

                      <td className="whitespace-nowrap">
                        <AttendanceStatusBadge status={item.status} />
                      </td>

                      <td className="text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAttendanceForModal(item);
                            setIsRecordModalOpen(true);
                          }}
                          className="btn btn-ghost btn-xs rounded-lg gap-1 text-primary hover:bg-primary/10"
                        >
                          <PiEye className="text-sm shrink-0" />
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
      </motion.section>

      {/* ==================== ATTENDANCE PUNCH RECORDS MODAL ==================== */}
      <AttendanceRecord
        attendance={selectedAttendanceForModal}
        isOpen={isRecordModalOpen}
        onClose={() => {
          setIsRecordModalOpen(false);
          setSelectedAttendanceForModal(null);
        }}
      />
    </motion.div>
  );
}
