"use client";

import { useState, useEffect, useMemo } from "react";
import { IoPlay, IoPause, IoTimeOutline, IoBriefcaseOutline, IoLocationOutline } from "react-icons/io5";
import { HiOutlineCheckCircle, HiOutlineClock } from "react-icons/hi2";
import CustomTextareaField from "@/components/form/input/CustomTextareaField";
import EmployeeProjectSelect from "@/components/input-fields/EmployeeProjectSelect";
import EmployeeWorkSiteSelect from "@/components/input-fields/EmployeeWorkSiteSelect";
import useAppStore from "@/hooks/useAppStore";
import CustomForm from "@/components/form/CustomForm";
import { usePunchInMutation, usePunchOut } from "@/graphql/punchIn-punchOut.api";
import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { motion } from "motion/react";
import toast from "react-hot-toast";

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

const formatSecondsToHHMMSS = (totalSeconds: number): string => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

export default function TodaysAttendanceCardV2() {
  const user = useAppStore((state) => state.user);
  const { punchIn, loading: punchInLoading } = usePunchInMutation();
  const { punchOut, loading: punchOutLoading } = usePunchOut();

  const loading = punchInLoading || punchOutLoading;

  // Real-time wall clock
  const [currentDateTime, setCurrentDateTime] = useState<Date>(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentDateTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch today's attendance
  const { data: attendanceResult, refetch, loading: attendanceLoading } = useQuery<any>(
    GET_TODAY_ATTENDANCE,
    { fetchPolicy: "cache-and-network" },
  );

  const attendanceData = attendanceResult?.getTodayAttendance?.data;
  const punchRecordsList = attendanceData?.punchRecords || [];

  const activePunchRecord = useMemo(() => {
    return punchRecordsList.find((record: any) => record.punchIn && !record.punchOut);
  }, [punchRecordsList]);

  const isCheckedIn = !!activePunchRecord;

  // Live Elapsed Time & Totals
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isEarlyCheckout, setIsEarlyCheckout] = useState(false);

  useEffect(() => {
    if (!activePunchRecord?.punchIn) {
      setElapsedSeconds(0);
      setIsEarlyCheckout(false);
      return;
    }

    const updateTimer = () => {
      const punchInMs = new Date(activePunchRecord.punchIn).getTime();
      const diffSeconds = Math.max(0, Math.floor((Date.now() - punchInMs) / 1000));
      setElapsedSeconds(diffSeconds);
      setIsEarlyCheckout(diffSeconds < 60);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activePunchRecord]);

  // Calculations
  const scheduledMinutes = attendanceData?.scheduleMinutes || 480; // default 8 hours (480 mins)
  const scheduledSeconds = scheduledMinutes * 60;

  // Previous completed punches total minutes
  const completedPunchMinutes = useMemo(() => {
    return punchRecordsList
      .filter((r: any) => r.punchIn && r.punchOut)
      .reduce((sum: number, r: any) => {
        const inMs = new Date(r.punchIn).getTime();
        const outMs = new Date(r.punchOut).getTime();
        return sum + Math.max(0, Math.floor((outMs - inMs) / 60000));
      }, 0);
  }, [punchRecordsList]);

  const totalWorkedSeconds = completedPunchMinutes * 60 + elapsedSeconds;
  const remainingSeconds = Math.max(0, scheduledSeconds - totalWorkedSeconds);
  const overtimeSeconds = Math.max(0, totalWorkedSeconds - scheduledSeconds);

  // Shift completion percentage
  const shiftProgressPercent = Math.min(
    100,
    Math.round((totalWorkedSeconds / scheduledSeconds) * 100),
  );

  const handlePunchAction = async (formData: any) => {
    try {
      if (isCheckedIn) {
        if (!formData.note?.trim()) {
          toast.error("Checkout note is required to clock out.");
          return;
        }

        // Punch Out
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

        if (res.data?.punchOut?.success || res.data?.punchOut?.statusCode === 200) {
          toast.success("Successfully clocked out! Great work today.");
          await refetch();
        } else {
          toast.error(res.data?.punchOut?.message || "Failed to clock out");
        }
      } else {
        // Punch In
        if (!formData.project_id || !formData.work_location) {
          toast.error("Please select both a Work Site and a Project to clock in.");
          return;
        }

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
          toast.success("Successfully clocked in! Have a productive shift.");
          await refetch();
        } else {
          toast.error(res.data?.punchIn?.message || "Failed to clock in");
        }
      }
    } catch (err: any) {
      console.error("Punch action error:", err);
      toast.error(err?.message || "An unexpected error occurred. Please try again.");
    }
  };

  return (
    <div className="bg-base-200/50 backdrop-blur-sm rounded-2xl border border-base-300 shadow-sm p-6 flex flex-col justify-between h-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-base-300">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                isCheckedIn
                  ? "bg-success/15 text-success border border-success/30"
                  : "bg-base-300 text-base-content/70 border border-base-300"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isCheckedIn ? "bg-success animate-pulse" : "bg-base-content/40"
                }`}
              />
              {isCheckedIn ? "Active • Clocked In" : "Not Clocked In"}
            </span>
            <span className="text-xs text-base-content/50">•</span>
            <span className="text-xs font-medium text-base-content/70">
              Shift: {Math.floor(scheduledMinutes / 60)}h 00m
            </span>
          </div>
          <h2 className="text-xl font-bold text-base-content mt-2 flex items-center gap-2">
            <IoTimeOutline className="text-primary text-2xl" />
            Check-in Workstation
          </h2>
        </div>

        {/* Live Date and Time */}
        <div className="text-right flex flex-col sm:items-end">
          <div className="text-sm font-semibold text-base-content font-mono">
            {currentDateTime.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hour12: true,
            })}
          </div>
          <div className="text-xs text-base-content/60">
            {currentDateTime.toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </div>
        </div>
      </div>

      {/* Main Clock & Metric Hero */}
      <div className="my-5 p-5 rounded-xl bg-gradient-to-br from-base-100 to-base-200 border border-base-300/80 shadow-xs">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Active Timer Display */}
          <div className="text-center sm:text-left">
            <p className="text-xs font-semibold uppercase tracking-wider text-base-content/60 mb-1 flex items-center gap-1 justify-center sm:justify-start">
              <HiOutlineClock className="text-sm" />
              {isCheckedIn ? "Current Session Duration" : "Today's Total Worked"}
            </p>
            <div className="text-4xl md:text-5xl font-extrabold font-mono tracking-tight text-base-content">
              {isCheckedIn ? formatSecondsToHHMMSS(elapsedSeconds) : formatSecondsToHHMMSS(totalWorkedSeconds)}
            </div>
          </div>

          {/* Shift Goal Progress Ring / Bar */}
          <div className="w-full sm:w-48 flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-medium text-base-content/70">
              <span>Shift Progress</span>
              <span className="font-semibold text-primary">{shiftProgressPercent}%</span>
            </div>
            <div className="w-full bg-base-300 h-2.5 rounded-full overflow-hidden">
              <motion.div
                className="bg-primary h-full rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${shiftProgressPercent}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-base-content/50">
              <span>0h</span>
              <span>Goal: {Math.floor(scheduledMinutes / 60)}h</span>
            </div>
          </div>
        </div>

        {/* 3 Metrics Row */}
        <div className="grid grid-cols-3 gap-3 pt-4 mt-4 border-t border-base-300/60 text-center">
          <div className="p-2 rounded-lg bg-base-200/50">
            <span className="block text-[11px] text-base-content/60 font-medium">Today's Total</span>
            <span className="text-sm font-bold font-mono text-base-content">
              {formatSecondsToHHMMSS(totalWorkedSeconds)}
            </span>
          </div>

          <div className="p-2 rounded-lg bg-base-200/50">
            <span className="block text-[11px] text-base-content/60 font-medium">Scheduled</span>
            <span className="text-sm font-bold font-mono text-base-content">
              {formatSecondsToHHMMSS(scheduledSeconds)}
            </span>
          </div>

          <div className="p-2 rounded-lg bg-base-200/50">
            <span className="block text-[11px] text-base-content/60 font-medium">
              {overtimeSeconds > 0 ? "Overtime" : "Remaining"}
            </span>
            <span
              className={`text-sm font-bold font-mono ${
                overtimeSeconds > 0 ? "text-success" : "text-base-content"
              }`}
            >
              {overtimeSeconds > 0
                ? `+${formatSecondsToHHMMSS(overtimeSeconds)}`
                : formatSecondsToHHMMSS(remainingSeconds)}
            </span>
          </div>
        </div>
      </div>

      {/* Dynamic Form Area */}
      <CustomForm
        submitHandler={handlePunchAction}
        className="space-y-4"
      >
        {!isCheckedIn ? (
          /* Check In Configuration */
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-base-content/70 flex items-center gap-1 mb-1.5">
                  <IoLocationOutline className="text-primary" />
                  Work Site Location <span className="text-error">*</span>
                </label>
                <EmployeeWorkSiteSelect
                  dataAuto="work_location_select"
                  name="work_location"
                  label=""
                  required={true}
                  placeholder="Select Work Site"
                  query={{ userId: user?.id }}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-base-content/70 flex items-center gap-1 mb-1.5">
                  <IoBriefcaseOutline className="text-primary" />
                  Assigned Project <span className="text-error">*</span>
                </label>
                <EmployeeProjectSelect
                  dataAuto="project_select"
                  name="project_id"
                  label=""
                  required={true}
                  placeholder="Select Project"
                  query={{ userId: user?.id }}
                />
              </div>
            </div>

            {/* Clock In Submit Button */}
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={loading || attendanceLoading}
              className="btn btn-success w-full rounded-xl text-white font-semibold text-base shadow-sm gap-2 h-11 cursor-pointer"
            >
              {loading ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                <IoPlay className="text-xl" />
              )}
              <span>Clock In Now</span>
            </motion.button>
          </div>
        ) : (
          /* Clocked In - Status & Checkout Form */
          <div className="space-y-3">
            {/* Active Session Info Box */}
            <div className="p-3.5 rounded-xl bg-success/5 border border-success/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-success flex items-center gap-1">
                  <HiOutlineCheckCircle /> Currently Working On
                </span>
                <p className="text-sm font-bold text-base-content">
                  {activePunchRecord?.project?.name || "Assigned Project"}
                </p>
                <p className="text-xs text-base-content/60 flex items-center gap-1">
                  <IoLocationOutline className="text-primary" />
                  {activePunchRecord?.workSite?.name || "Main Office"} • Clocked in at{" "}
                  {activePunchRecord?.punchIn
                    ? new Date(activePunchRecord.punchIn).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : "Recently"}
                </p>
              </div>
            </div>

            {/* Note Textarea */}
            <div>
              <label className="text-xs font-semibold text-base-content/70 block mb-1">
                Checkout Notes <span className="text-error">*</span>
              </label>
              <CustomTextareaField
                dataAuto="note_textarea"
                name="note"
                placeholder="Required: What did you accomplish in this session?"
                rows={2}
                required={true}
              />
            </div>

            {/* Clock Out Submit Button */}
            <div
              className={`w-full ${isEarlyCheckout ? "tooltip tooltip-top w-full" : ""}`}
              data-tip={
                isEarlyCheckout
                  ? "As per policy, checkout is enabled after 1 minute of clocking in."
                  : ""
              }
            >
              <motion.button
                whileHover={!isEarlyCheckout && !loading ? { scale: 1.01 } : {}}
                whileTap={!isEarlyCheckout && !loading ? { scale: 0.99 } : {}}
                type="submit"
                disabled={loading || isEarlyCheckout}
                className={`btn btn-error w-full rounded-xl text-white font-semibold text-base shadow-sm gap-2 h-11 cursor-pointer ${
                  isEarlyCheckout ? "btn-disabled opacity-60 cursor-not-allowed" : ""
                }`}
              >
                {loading ? (
                  <span className="loading loading-spinner loading-sm" />
                ) : (
                  <>
                    <IoPause className="text-xl" />
                    {!isEarlyCheckout && (
                      <span className="relative flex h-2 w-2 mr-1">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                      </span>
                    )}
                    <span>{isEarlyCheckout ? "Clock Out (Wait 1 min)" : "Clock Out"}</span>
                  </>
                )}
              </motion.button>
            </div>
          </div>
        )}
      </CustomForm>

      {/* Direct Link to Dedicated Attendance Page */}
      <div className="mt-4 pt-3 border-t border-base-200 flex items-center justify-between text-xs">
        <span className="text-base-content/60">Need to see all check-in/out records?</span>
        <a
          href="/my-activities/today-attendance"
          className="text-primary hover:underline font-semibold flex items-center gap-1"
        >
          View Today&apos;s Workstation &amp; History &rarr;
        </a>
      </div>
    </div>
  );
}
