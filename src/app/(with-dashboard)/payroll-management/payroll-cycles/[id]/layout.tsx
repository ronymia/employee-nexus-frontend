export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function PayrollCycleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
