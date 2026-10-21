"use client";

import { useQuery } from "@apollo/client/react";
import { EMPLOYEE_DASHBOARD } from "@/graphql";
import { IEmployeeDashboardResponse } from "@/types/dashboard.type";
import CustomLoading from "@/components/loader/CustomLoading";

// Components
import WelcomeBanner from "./components/WelcomeBanner";
import QuickStatsGrid from "./components/QuickStatsGrid";
import TodaysAttendanceCardV2 from "./components/TodaysAttendanceCardV2";
import LeaveBalanceCard from "./components/LeaveBalanceCard";
import RecentAttendance from "./components/RecentAttendance";
import TaskOverview from "./components/TaskOverview";
import PayrollSummary from "./components/PayrollSummary";
import DashboardNotifications from "./components/DashboardNotifications";

export default function EmployeeDashboard() {
  const { data, loading } = useQuery<{
    employeeDashboard: IEmployeeDashboardResponse;
  }>(EMPLOYEE_DASHBOARD, {
    fetchPolicy: "cache-and-network",
  });

  const dashboardData = data?.employeeDashboard?.data;

  if (loading && !dashboardData) {
    return <CustomLoading />;
  }

  if (!dashboardData) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-base-content/70">No dashboard data available</p>
      </div>
    );
  }

  const {
    personalInfo,
    attendanceSummary,
    leaveSummary,
    payrollSummary,
    taskOverview,
    notifications,
  } = dashboardData;

  return (
    <div className="w-full space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
      {/* 1. Top Welcome Banner */}
      <WelcomeBanner personalInfo={personalInfo} />

      {/* 2. Quick Stats Grid */}
      <QuickStatsGrid
        attendanceSummary={attendanceSummary}
        taskOverview={taskOverview}
        leaveSummary={leaveSummary}
        payrollSummary={payrollSummary}
      />

      {/* 3. Redesigned Attendance Check In / Out & Leave Balance (Equal Height Row) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="h-full">
          <TodaysAttendanceCardV2 />
        </div>
        <div className="h-full">
          <LeaveBalanceCard leaveSummary={leaveSummary} />
        </div>
      </div>

      {/* 4. Recent Attendance History */}
      <RecentAttendance recentAttendance={attendanceSummary.recentAttendance} />

      {/* 5. Projects & Compensation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="h-full">
          <TaskOverview taskOverview={taskOverview} />
        </div>
        <div className="h-full">
          <PayrollSummary payrollSummary={payrollSummary} />
        </div>
      </div>

      {/* 6. Notifications */}
      {notifications?.recent && notifications.recent.length > 0 && (
        <DashboardNotifications notifications={notifications} />
      )}
    </div>
  );
}
