"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CheckCircle, XCircle, Clock, Phone, Settings } from "lucide-react";
import {
  collection,
  query,
  where,
  onSnapshot,
  updateDoc,
  doc,
  getDoc,
  setDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

interface OtpRequest {
  id: string;
  phoneNumber: string;
  countryCode: string;
  status: "pending" | "approved" | "rejected";
  otpDigits: number;
  createdAt: Date;
}

interface OtpConfig {
  digits: 4 | 6;
  requiresApproval: boolean;
}

export function AdminApprovalPanel() {
  const [requests, setRequests] = useState<OtpRequest[]>([]);
  const [loading, setLoading] = useState<string>("");
  const [otpConfig, setOtpConfig] = useState<OtpConfig>({
    digits: 6,
    requiresApproval: true,
  });
  const [configLoading, setConfigLoading] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, "otpRequests"),
      where("status", "==", "pending")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const requestsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
      })) as OtpRequest[];

      setRequests(
        requestsData.sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
        )
      );
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const configDoc = await getDoc(doc(db, "config", "otp"));
        if (configDoc.exists()) {
          const data = configDoc.data() as OtpConfig;
          setOtpConfig(data);
        }
      } catch (error) {
        console.error("Error fetching config:", error);
      }
    };
    fetchConfig();
  }, []);

  const handleApproval = async (
    requestId: string,
    status: "approved" | "rejected"
  ) => {
    setLoading(requestId);
    try {
      await updateDoc(doc(db, "otpRequests", requestId), {
        status,
        [`${status}At`]: new Date(),
      });
    } catch (error) {
      console.error("Error updating request:", error);
    } finally {
      setLoading("");
    }
  };

  const updateConfig = async () => {
    setConfigLoading(true);
    try {
      await setDoc(doc(db, "config", "otp"), otpConfig);
    } catch (error) {
      console.error("Error updating config:", error);
    } finally {
      setConfigLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-6 space-y-6" dir="rtl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            إعدادات رمز التحقق
          </CardTitle>
          <CardDescription>
            تكوين عدد أرقام رمز التحقق ومتطلبات الموافقة
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="digits">عدد أرقام رمز التحقق</Label>
              <select
                id="digits"
                value={otpConfig.digits}
                onChange={(e) =>
                  setOtpConfig({
                    ...otpConfig,
                    digits: Number(e.target.value) as 4 | 6,
                  })
                }
                className="w-full p-3 border border-border rounded-lg bg-input text-foreground text-right"
              >
                <option value={4}>4 أرقام</option>
                <option value={6}>6 أرقام</option>
              </select>
            </div>

            <div className="flex items-center justify-between space-x-2">
              <Label htmlFor="approval" className="text-right">
                يتطلب موافقة المشرف
              </Label>
              <Switch
                id="approval"
                checked={otpConfig.requiresApproval}
                onCheckedChange={(checked) =>
                  setOtpConfig({ ...otpConfig, requiresApproval: checked })
                }
              />
            </div>
          </div>

          <Button
            onClick={updateConfig}
            disabled={configLoading}
            className="w-full md:w-auto"
          >
            {configLoading ? "جاري الحفظ..." : "حفظ الإعدادات"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="w-5 h-5" />
            لوحة الموافقة على طلبات التحقق
          </CardTitle>
          <CardDescription>
            مراجعة والموافقة على طلبات التحقق من أرقام الهواتف
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              لا توجد طلبات في انتظار الموافقة
            </div>
          ) : (
            <div className="space-y-4">
              {requests.map((request) => (
                <Card
                  key={request.id}
                  className="border-l-4 border-l-yellow-400"
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">
                            <Clock className="w-3 h-3 ml-1" />
                            في الانتظار
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {request.createdAt.toLocaleString("ar-SA")}
                          </span>
                        </div>
                        <div className="text-lg font-semibold">
                          {request.countryCode} {request.phoneNumber}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          رمز التحقق: {request.otpDigits} أرقام
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => handleApproval(request.id, "approved")}
                          disabled={loading === request.id}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="w-4 h-4 ml-1" />
                          موافقة
                        </Button>
                        <Button
                          onClick={() => handleApproval(request.id, "rejected")}
                          disabled={loading === request.id}
                          variant="destructive"
                        >
                          <XCircle className="w-4 h-4 ml-1" />
                          رفض
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
