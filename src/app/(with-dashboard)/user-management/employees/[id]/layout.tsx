import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Employee View | Employee Nexus",
};

export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function EmployeeIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
