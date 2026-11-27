"use client";

import CustomLoading from "@/components/loader/CustomLoading";
import UserView from "@/components/ui/user/view/UserView";
import useRouteId from "@/hooks/useRouteId";

export default function EmployeeProfilePage() {
  const id = useRouteId("employees");

  if (!id) {
    return <CustomLoading />;
  }

  return <UserView userId={Number(id)} />;
}
