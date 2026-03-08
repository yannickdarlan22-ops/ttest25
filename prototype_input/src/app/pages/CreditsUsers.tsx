import { useEffect, useMemo, useState } from "react";
import { getUsers, updateUserCredits } from "../data/liveApi";
import { EMPTY_USERS } from "../data/liveApi";
import { Users, TrendingUp, DollarSign, Activity } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export function CreditsUsers() {
  const [usersData, setUsersData] = useState<any[]>(EMPTY_USERS);
  useEffect(() => {
    const load = async () => setUsersData(await getUsers());
    load();
    const t = setInterval(load, 12000);
    return () => clearInterval(t);
  }, []);

  // Build credit chart from real per-user data bucketed by hour of creation/last_request.
  // Falls back to stable zero-filled chart when no data — avoids Math.random() flicker.
  const creditsChartData = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, i) => ({
      hour: `${i}h`,
      vip: 0,
      premium: 0,
      free: 0,
    }));
    for (const u of usersData) {
      const lastRaw = u.last_request;
      if (!lastRaw) continue;
      const hour = new Date(lastRaw * 1000).getHours();
      const tier = u.tier as "vip" | "premium" | "free";
      if (buckets[hour] && tier in buckets[hour]) {
        (buckets[hour] as any)[tier] += u.creditsUsed || 0;
      }
    }
    return buckets;
  }, [usersData]);

  const totalActiveUsers = usersData.filter((u) => u.status === "active").length;
  const freeCount = usersData.filter((u) => u.tier === "free").length;
  const premiumCount = usersData.filter((u) => u.tier === "premium").length;
  const vipCount = usersData.filter((u) => u.tier === "vip").length;
  const totalCreditsToday = usersData.reduce((sum, u) => sum + u.creditsUsed, 0);
  const totalRequestsToday = usersData.reduce((sum, u) => sum + u.requestsToday, 0);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl text-[#111827] mb-2">Credits & Users</h1>
        <p className="text-[#6B7280]">User management and credit consumption</p>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-5 h-5 text-[#2563EB]" />
            <span className="text-sm text-[#6B7280]">Total Active Users</span>
          </div>
          <div className="text-3xl text-[#111827]">{totalActiveUsers}</div>
          <div className="flex gap-3 mt-2 text-sm">
            <span className="text-[#D97706]">{vipCount} VIP</span>
            <span className="text-[#2563EB]">{premiumCount} PRO</span>
            <span className="text-[#6B7280]">{freeCount} FREE</span>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-5 h-5 text-[#16A34A]" />
            <span className="text-sm text-[#6B7280]">Credits Consumed Today</span>
          </div>
          <div className="text-3xl text-[#111827]">{totalCreditsToday.toLocaleString()}</div>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-5 h-5 text-[#0EA5E9]" />
            <span className="text-sm text-[#6B7280]">Requests Today</span>
          </div>
          <div className="text-3xl text-[#111827]">{totalRequestsToday.toLocaleString()}</div>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-5 h-5 text-[#D97706]" />
            <span className="text-sm text-[#6B7280]">Avg Credits/User</span>
          </div>
          <div className="text-3xl text-[#111827]">
            {totalActiveUsers > 0 ? Math.round(totalCreditsToday / totalActiveUsers).toLocaleString() : "0"}
          </div>
        </div>
      </div>

      {/* Credits Consumption Chart */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-4">Credits Consumption (Last 24h)</h2>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={creditsChartData}>
            <defs>
              <linearGradient id="vipGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#D97706" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#D97706" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="premiumGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="freeGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6B7280" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6B7280" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
            <XAxis dataKey="hour" stroke="#6B7280" />
            <YAxis stroke="#6B7280" />
            <Tooltip
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: "8px",
              }}
            />
            <Area
              type="monotone"
              dataKey="vip"
              stackId="1"
              stroke="#D97706"
              fill="url(#vipGradient)"
            />
            <Area
              type="monotone"
              dataKey="premium"
              stackId="1"
              stroke="#2563EB"
              fill="url(#premiumGradient)"
            />
            <Area
              type="monotone"
              dataKey="free"
              stackId="1"
              stroke="#6B7280"
              fill="url(#freeGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* User Management Table */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-4">User Management</h2>
        <div className="space-y-2">
          <div className="grid grid-cols-7 gap-4 px-4 py-2 text-sm text-[#6B7280]">
            <div>User ID</div>
            <div>Tier</div>
            <div className="text-right">Credits Used</div>
            <div className="text-right">Daily Limit</div>
            <div className="text-right">Requests Today</div>
            <div>Last Active</div>
            <div className="text-right">Actions</div>
          </div>
          {usersData.map((user) => {
            const usagePercent = (user.creditsUsed / user.dailyLimit) * 100;
            return (
              <div
                key={user.id}
                className="grid grid-cols-7 gap-4 px-4 py-3 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]"
              >
                <div className="text-[#111827] font-mono text-sm">{user.id}</div>
                <div>
                  <span
                    className={`px-2 py-0.5 text-xs rounded ${
                      user.tier === "vip"
                        ? "bg-[#D97706]/20 text-[#D97706]"
                        : user.tier === "premium"
                        ? "bg-[#2563EB]/20 text-[#2563EB]"
                        : "bg-[#6B7280]/20 text-[#6B7280]"
                    }`}
                  >
                    {user.tier.toUpperCase()}
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-[#111827]">{Number(user.creditsUsed ?? 0).toLocaleString()}</div>
                  <div className="text-xs text-[#6B7280]">{usagePercent.toFixed(1)}%</div>
                </div>
                <div className="text-right text-[#111827]">{Number(user.dailyLimit ?? 0).toLocaleString()}</div>
                <div className="text-right text-[#111827]">{user.requestsToday}</div>
                <div className="text-[#6B7280] text-sm">{user.lastActive}</div>
                <div className="text-right">
                  {user.status === "quota_reached" ? (
                    <span className="px-2 py-1 bg-[#DC2626]/20 text-[#DC2626] text-xs rounded">
                      QUOTA REACHED
                    </span>
                  ) : (
                    <button onClick={async () => { const v = prompt("Nouveau daily limit (credits)", String(user.dailyLimit ?? 0)); if(!v) return; const n = Number(v); if(Number.isNaN(n)) return; await updateUserCredits(user.id, n); setUsersData(await getUsers()); }} className="px-3 py-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#111827] text-xs rounded transition-colors">
                      Manage
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tier Configuration */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-4">Tier Configuration</h2>
        <div className="grid grid-cols-3 gap-4">
          {[
            {
              tier: "free",
              label: "FREE",
              color: "#6B7280",
              dailyLimit: 5000,
              maxTokens: 2048,
              maxLength: 500,
              priority: "Low",
            },
            {
              tier: "premium",
              label: "PREMIUM",
              color: "#2563EB",
              dailyLimit: 50000,
              maxTokens: 4096,
              maxLength: 2000,
              priority: "Medium",
            },
            {
              tier: "vip",
              label: "VIP",
              color: "#D97706",
              dailyLimit: 500000,
              maxTokens: 8192,
              maxLength: 10000,
              priority: "High",
            },
          ].map((config) => (
            <div
              key={config.tier}
              className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]"
            >
              <div
                className="text-lg mb-4"
                style={{ color: config.color }}
              >
                {config.label}
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Daily Limit</span>
                  <span className="text-[#111827]">{config.dailyLimit.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Max Tokens</span>
                  <span className="text-[#111827]">{config.maxTokens}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Max Text Length</span>
                  <span className="text-[#111827]">{config.maxLength}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Priority</span>
                  <span className="text-[#111827]">{config.priority}</span>
                </div>
              </div>
              <button className="w-full mt-4 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-[#111827] rounded transition-colors text-sm">
                Edit Config
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}






