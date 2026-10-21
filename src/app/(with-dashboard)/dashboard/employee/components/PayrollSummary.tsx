import { IPayrollSummaryEmployee } from "@/types/dashboard.type";
import { customFormatDate } from "@/utils/date-format.utils";
import { HiOutlineCurrencyDollar, HiOutlineArrowRight } from "react-icons/hi2";
import Link from "next/link";

interface IPayrollSummaryProps {
  payrollSummary: IPayrollSummaryEmployee;
}

export default function PayrollSummary({
  payrollSummary,
}: IPayrollSummaryProps) {
  const currentNet = payrollSummary?.currentMonth?.netPay || 0;
  const currentGross = payrollSummary?.currentMonth?.grossPay || 0;
  const currentDeductions = payrollSummary?.currentMonth?.totalDeductions || 0;
  const currentStatus = payrollSummary?.currentMonth?.status || "PROCESSING";

  return (
    <div className="bg-base-200/50 backdrop-blur-sm rounded-2xl border border-base-300 shadow-xs p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between pb-4 border-b border-base-300 mb-4">
          <div className="flex items-center gap-2">
            <HiOutlineCurrencyDollar className="text-primary text-2xl" />
            <h3 className="text-lg font-bold text-base-content">
              Compensation & Payslips
            </h3>
          </div>
          <Link
            href="/payslips"
            className="btn btn-outline btn-primary btn-xs rounded-lg gap-1 font-semibold"
          >
            My Payslips
            <HiOutlineArrowRight className="text-xs" />
          </Link>
        </div>

        {/* Current Month Highlight Card */}
        <div className="rounded-xl bg-gradient-to-r from-primary to-emerald-500 text-white p-5 shadow-xs mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
              Current Month Estimated Net
            </span>
            <span className="badge badge-sm bg-white/20 text-white border-0 font-medium uppercase tracking-wide">
              {currentStatus}
            </span>
          </div>

          <div className="text-3xl md:text-4xl font-extrabold font-mono tracking-tight mb-1 text-white">
            ${currentNet.toLocaleString()}
          </div>
          <p className="text-xs text-white/70">Disbursement for this pay period</p>

          <div className="grid grid-cols-2 gap-2 mt-3.5 pt-3 border-t border-white/20 text-xs text-white/90">
            <div>
              <span className="opacity-70">Gross:</span> ${currentGross.toLocaleString()}
            </div>
            <div className="text-right">
              <span className="opacity-70">Deductions:</span> ${currentDeductions.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Year-to-Date & Recent Payment */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-base-100 rounded-xl border border-base-300/80">
            <span className="text-base-content/60 block font-medium">Last Disbursement</span>
            <div className="font-bold text-sm text-base-content mt-1">
              ${payrollSummary?.lastPayment?.netPay?.toLocaleString() || "0"}
            </div>
            <span className="text-[11px] text-base-content/50">
              {payrollSummary?.lastPayment?.month || "Previous Cycle"}
            </span>
          </div>

          <div className="p-3 bg-base-100 rounded-xl border border-base-300/80">
            <span className="text-base-content/60 block font-medium">Payment Date</span>
            <div className="font-semibold text-xs text-base-content mt-1">
              {payrollSummary?.lastPayment?.paidDate
                ? customFormatDate(payrollSummary.lastPayment.paidDate)
                : "Scheduled End of Month"}
            </div>
            <span className="text-[11px] text-success font-medium">Direct Deposit</span>
          </div>
        </div>
      </div>
    </div>
  );
}
