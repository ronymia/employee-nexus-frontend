export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function WorkScheduleIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
