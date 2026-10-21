"use client";

import { IPersonalInfo } from "@/types/dashboard.type";
import { HiOutlineUser, HiOutlineCalendar, HiOutlineArrowRight } from "react-icons/hi2";
import { customFormatDate } from "@/utils/date-format.utils";
import Link from "next/link";
import useAppStore from "@/hooks/useAppStore";

interface IWelcomeBannerProps {
  personalInfo?: IPersonalInfo;
}

export default function WelcomeBanner({ personalInfo }: IWelcomeBannerProps) {
  const user = useAppStore((state) => state.user);

  const fullName = personalInfo?.fullName || user?.profile?.fullName || "Employee";
  const designation = personalInfo?.designation || "Team Member";
  const department = personalInfo?.department || "General Department";
  const employeeId = personalInfo?.employeeId || `TH-EMP-${String(user?.id || 1).padStart(3, "0")}`;
  const joiningDate = personalInfo?.joiningDate || user?.createdAt || new Date().toISOString();

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .map((n: string) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/10 via-base-200/60 to-base-200 border border-base-300 shadow-xs p-6 md:p-8">
      {/* Decorative background glow */}
      <div className="absolute -top-12 -right-12 w-64 h-64 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 md:gap-5">
          {/* Avatar with gradient ring */}
          <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-tr from-primary to-emerald-400 p-0.5 shadow-md flex-shrink-0">
            <div className="w-full h-full rounded-2xl bg-base-100 flex items-center justify-center font-bold text-xl md:text-2xl text-primary">
              {initials}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-extrabold text-base-content tracking-tight">
                Welcome back, {fullName}!
              </h1>
            </div>
            <p className="text-base-content/70 text-sm md:text-base font-medium mt-1">
              {designation} <span className="text-base-content/40">•</span> {department}
            </p>
          </div>
        </div>

        {/* Right Info Badges & Action */}
        <div className="flex flex-wrap items-center gap-3 md:gap-4 text-xs md:text-sm">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-base-100/80 border border-base-300 text-base-content/80 shadow-2xs">
            <HiOutlineUser className="text-primary text-base" />
            <span className="font-semibold">{employeeId}</span>
          </div>

          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-base-100/80 border border-base-300 text-base-content/80 shadow-2xs">
            <HiOutlineCalendar className="text-primary text-base" />
            <span>Joined {customFormatDate(joiningDate, "MMM YYYY")}</span>
          </div>

          <Link
            href="/profile"
            className="btn btn-primary btn-sm rounded-xl gap-1.5 font-semibold text-white shadow-xs ml-auto sm:ml-0"
          >
            My Profile
            <HiOutlineArrowRight className="text-xs" />
          </Link>
        </div>
      </div>
    </div>
  );
}
