"use client";

import CustomLoading from "@/components/loader/CustomLoading";
import useRouteId from "@/hooks/useRouteId";
import WorkScheduleForm from "../../WorkScheduleForm";

export default function UpdateWorkSchedulePage() {
  const id = useRouteId("work-schedules");
  if (!id) {
    return <CustomLoading />;
  }
  return <WorkScheduleForm id={Number(id)} />;
}
