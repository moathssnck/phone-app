"use client";

import type React from "react";
import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Loader2,
  Phone,
  Shield,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

type ApprovalStatus = "pending" | "approved" | "rejected";

interface OtpRequest {
  phoneNumber: string;
  countryCode: string;
  status: ApprovalStatus;
  otpDigits: number;
  createdAt: Date;
  approvedAt?: Date;
  rejectedAt?: Date;
}

interface OtpConfig {
  digits: 4 | 6;
  requiresApproval: boolean;
}

export function ArabicOtpForm() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpDigits, setOtpDigits] = useState<4 | 6>(6);
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const [step, setStep] = useState<"phone" | "approval" | "otp">("phone");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [attemptCount, setAttemptCount] = useState(0);
  const [approvalStatus, setApprovalStatus] =
    useState<ApprovalStatus>("pending");
  const [requestId, setRequestId] = useState("");
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const fetchOtpConfig = async () => {
      try {
        const configDoc = await getDoc(doc(db, "config", "otp"));
        if (configDoc.exists()) {
          const data = configDoc.data() as OtpConfig;
          setOtpDigits(data.digits || 6);
          setRequiresApproval(
            data.requiresApproval !== undefined ? data.requiresApproval : true
          );
        }
      } catch (error) {
        console.error("Error fetching OTP config:", error);
      }
    };
    fetchOtpConfig();
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (step === "approval" && requestId) {
      interval = setInterval(async () => {
        try {
          const requestDoc = await getDoc(doc(db, "otpRequests", requestId));
          if (requestDoc.exists()) {
            const data = requestDoc.data() as OtpRequest;
            setApprovalStatus(data.status);

            if (data.status === "approved") {
              setStep("otp");
              setOtp(Array(data.otpDigits).fill(""));
              setSuccess(
                `تم الموافقة على طلبك. تم إرسال رمز التحقق المكون من ${data.otpDigits} أرقام`
              );
            } else if (data.status === "rejected") {
              setError("تم رفض طلب التحقق من قبل المشرف");
            }
          }
        } catch (error) {
          console.error("Error checking approval status:", error);
        }
      }, 3000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [step, requestId]);

  // Arabic country codes for common Arab countries
  const arabCountryCodes = [
    { code: "+966", country: "السعودية", flag: "🇸🇦" },
    { code: "+971", country: "الإمارات", flag: "🇦🇪" },
    { code: "+965", country: "الكويت", flag: "🇰🇼" },
    { code: "+974", country: "قطر", flag: "🇶🇦" },
    { code: "+973", country: "البحرين", flag: "🇧🇭" },
    { code: "+968", country: "عُمان", flag: "🇴🇲" },
    { code: "+962", country: "الأردن", flag: "🇯🇴" },
    { code: "+961", country: "لبنان", flag: "🇱🇧" },
    { code: "+20", country: "مصر", flag: "🇪🇬" },
    { code: "+212", country: "المغرب", flag: "🇲🇦" },
  ];

  const [selectedCountry, setSelectedCountry] = useState(arabCountryCodes[0]);

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!phoneNumber || phoneNumber.length < 8) {
      setError("يرجى إدخال رقم هاتف صحيح");
      return;
    }

    setIsLoading(true);

    try {
      if (requiresApproval) {
        const newRequestId = `${
          selectedCountry.code
        }${phoneNumber}_${Date.now()}`;
        const otpRequest: OtpRequest = {
          phoneNumber,
          countryCode: selectedCountry.code,
          status: "pending",
          otpDigits,
          createdAt: new Date(),
        };

        await setDoc(doc(db, "otpRequests", newRequestId), otpRequest);
        setRequestId(newRequestId);
        setStep("approval");
        setApprovalStatus("pending");
        setSuccess("تم إرسال طلبك للمراجعة. يرجى الانتظار للموافقة");
      } else {
        setStep("otp");
        setOtp(Array(otpDigits).fill(""));
        setSuccess(`تم إرسال رمز التحقق المكون من ${otpDigits} أرقام`);
      }
    } catch (error) {
      setError("حدث خطأ في إرسال الطلب. يرجى المحاولة مرة أخرى");
      console.error("Error submitting request:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value && index < otpDigits - 1) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const otpCode = otp.join("");
    if (otpCode.length !== otpDigits) {
      setError("يرجى إدخال رمز التحقق كاملاً");
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);
      setAttemptCount((prev) => prev + 1);

      if (attemptCount === 0) {
        setError("رمز التحقق غير صحيح");
        setOtp(Array(otpDigits).fill(""));
        otpRefs.current[0]?.focus();
      } else {
        setSuccess("تم التحقق من الرقم بنجاح!");
      }
    }, 1500);
  };

  const resendOtp = () => {
    setOtp(Array(otpDigits).fill(""));
    setError("");
    setAttemptCount(0);
    setSuccess("تم إعادة إرسال رمز التحقق");
  };

  const getApprovalStatusIcon = () => {
    switch (approvalStatus) {
      case "pending":
        return <Clock className="w-6 h-6 text-yellow-500" />;
      case "approved":
        return <CheckCircle className="w-6 h-6 text-green-500" />;
      case "rejected":
        return <XCircle className="w-6 h-6 text-red-500" />;
    }
  };

  const getApprovalStatusText = () => {
    switch (approvalStatus) {
      case "pending":
        return "في انتظار الموافقة...";
      case "approved":
        return "تم قبول الطلب";
      case "rejected":
        return "تم رفض الطلب";
    }
  };

  return (
    <div className="w-full max-w-md mx-auto" dir="rtl">
      <Card className="bg-card border-border shadow-lg">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            {step === "phone" ? (
              <Phone className="w-6 h-6 text-blue-700" />
            ) : step === "approval" ? (
              getApprovalStatusIcon()
            ) : (
              <Shield className="w-6 h-6 text-blue-700" />
            )}
          </div>
          <CardTitle className="text-2xl font-bold text-foreground">
            {step === "phone"
              ? "تسجيل الدخول"
              : step === "approval"
              ? "مراجعة الطلب"
              : "تأكيد رقم الهاتف"}
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {step === "phone"
              ? "أدخل رقم هاتفك لتلقي رمز التحقق"
              : step === "approval"
              ? getApprovalStatusText()
              : `أدخل الرمز المكون من ${otpDigits} أرقام المرسل إلى ${selectedCountry.code} ${phoneNumber}`}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription className="text-right">
                {error}
              </AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="border-green-200 bg-green-50 text-green-800">
              <AlertDescription className="text-right">
                {success}
              </AlertDescription>
            </Alert>
          )}

          {step === "phone" ? (
            <form onSubmit={handlePhoneSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="country" className="text-right block">
                  الدولة
                </Label>
                <select
                  id="country"
                  value={selectedCountry.code}
                  onChange={(e) => {
                    const country = arabCountryCodes.find(
                      (c) => c.code === e.target.value
                    );
                    if (country) setSelectedCountry(country);
                  }}
                  className="w-full p-2 border border-border rounded-lg bg-input text-foreground text-right focus:ring-2 focus:ring-ring focus:border-transparent"
                >
                  {arabCountryCodes.map((country) => (
                    <option key={country.code} value={country.code}>
                      {country.flag} {country.country} ({country.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="text-right block">
                  رقم الهاتف
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="phone"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="5xxxxxxxx"
                    className="flex-1 text-right"
                    dir="ltr"
                  />
                  <div className="px-3 py-1 bg-muted border border-border rounded-lg text-muted-foreground min-w-fit">
                    {selectedCountry.code}
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-blue-700 hover:bg-primary/90 text-primary-foreground"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    جاري الإرسال...
                  </>
                ) : requiresApproval ? (
                  "إرسال طلب التحقق"
                ) : (
                  "إرسال رمز التحقق"
                )}
              </Button>
            </form>
          ) : step === "approval" ? (
            <div className="text-center space-y-4">
              <div className="p-6 bg-muted/50 rounded-lg">
                <p className="text-lg font-medium mb-2">
                  رقم الهاتف المطلوب التحقق منه:
                </p>
                <p className="text-xl font-bold text-primary">
                  {selectedCountry.code} {phoneNumber}
                </p>
              </div>

              {approvalStatus === "pending" && (
                <div className="flex items-center justify-center gap-2 text-yellow-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري مراجعة الطلب...</span>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStep("phone");
                  setError("");
                  setSuccess("");
                  setApprovalStatus("pending");
                }}
                className="w-full"
              >
                العودة لتعديل الرقم
              </Button>
            </div>
          ) : (
            <form onSubmit={handleOtpSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label className="text-right block">رمز التحقق</Label>
                <div className="flex gap-2 justify-center" dir="ltr">
                  {Array(otpDigits)
                    .fill(0)
                    .map((_, index) => (
                      <Input
                        key={index}
                        ref={(el) => (otpRefs.current[index] = el)}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={otp[index] || ""}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        className="w-12 h-12 text-center text-lg font-semibold"
                      />
                    ))}
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    جاري التحقق...
                  </>
                ) : (
                  "تأكيد الرمز"
                )}
              </Button>

              <div className="text-center space-y-2">
                <p className="text-sm text-muted-foreground">لم تتلق الرمز؟</p>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={resendOtp}
                  className="text-primary hover:text-primary/80"
                >
                  إعادة الإرسال
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setStep("phone");
                    setOtp(Array(otpDigits).fill(""));
                    setError("");
                    setSuccess("");
                  }}
                  className="text-muted-foreground hover:text-foreground mr-4"
                >
                  تغيير الرقم
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
