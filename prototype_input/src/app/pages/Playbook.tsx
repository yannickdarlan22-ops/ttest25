import { useEffect, useState } from "react";
import { getPlaybookRules } from "../data/liveApi";
import { EMPTY_PLAYBOOK_RULES } from "../data/liveApi";
import { FileCode, Upload, CheckCircle, ChevronDown } from "lucide-react";


export function Playbook() {
  const [rulesData, setRulesData] = useState<any[]>(EMPTY_PLAYBOOK_RULES);
  const [expandedRules, setExpandedRules] = useState<Set<string>>(new Set());

  useEffect(() => {
    const load = async () => setRulesData(await getPlaybookRules());
    load();
    const t = setInterval(load, 12000);
    return () => clearInterval(t);
  }, []);

  const toggleRule = (ruleId: string) => {
    const newExpanded = new Set(expandedRules);
    if (newExpanded.has(ruleId)) {
      newExpanded.delete(ruleId);
    } else {
      newExpanded.add(ruleId);
    }
    setExpandedRules(newExpanded);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "monitoring":
        return "bg-[#16A34A]/20 text-[#16A34A]";
      case "triggered":
        return "bg-[#D97706]/20 text-[#D97706]";
      case "in_cooldown":
        return "bg-[#0EA5E9]/20 text-[#0EA5E9]";
      default:
        return "bg-[#6B7280]/20 text-[#6B7280]";
    }
  };

  // Execution history is tracked per rule via execution_count / success_count on the server.
  // A detailed per-event history table requires a playbook_history table — not yet implemented.

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl text-[#111827] mb-2">Playbook</h1>
          <p className="text-[#6B7280]">Automated remediation rules and execution history</p>
        </div>
        <div className="flex gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-[#F8FAFC] hover:bg-[#E5E7EB] text-[#111827] rounded-lg transition-colors">
            <FileCode className="w-4 h-4" />
            Edit Playbook
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg transition-colors">
            <Upload className="w-4 h-4" />
            Push to All Workers
          </button>
        </div>
      </div>

      {/* Playbook Version */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm text-[#6B7280]">Global Playbook Version:</span>
            <span className="text-[#111827] ml-2 font-mono">v2.4.1</span>
          </div>
          <div className="text-sm text-[#6B7280]">Last updated: Feb 24, 2026 18:42</div>
        </div>
      </div>

      {/* Active Rules */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-4">Active Rules ({rulesData.length})</h2>
        <div className="space-y-3">
          {rulesData.map((rule) => (
            <div
              key={rule.id}
              className="bg-[#F8FAFC] rounded-lg border border-[#E5E7EB] overflow-hidden"
            >
              <div
                className="p-4 cursor-pointer hover:bg-[#E5E7EB] transition-colors"
                onClick={() => toggleRule(rule.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1">
                    <ChevronDown
                      className={`w-5 h-5 text-[#6B7280] transition-transform ${
                        expandedRules.has(rule.id) ? "" : "-rotate-90"
                      }`}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1">
                        <span className="text-[#111827] font-semibold">{rule.id}</span>
                        <span className={`px-2 py-0.5 text-xs rounded ${getStatusColor(rule.status)}`}>
                          {rule.status.replace("_", " ").toUpperCase()}
                        </span>
                      </div>
                      <div className="text-sm text-[#6B7280]">{rule.description}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-[#111827]">
                      {rule.executionCount} executions
                    </div>
                    <div className="text-sm text-[#16A34A]">
                      {rule.successRate}% success
                    </div>
                  </div>
                </div>
              </div>

              {expandedRules.has(rule.id) && (
                <div className="px-4 pb-4 pt-2 border-t border-[#E5E7EB]">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="text-[#6B7280] mb-1">Symptom Condition</div>
                      <div className="text-[#111827] font-mono text-xs bg-[#F1F5F9] p-2 rounded">
                        {rule.symptom}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6B7280] mb-1">Action</div>
                      <div className="text-[#111827] font-mono text-xs bg-[#F1F5F9] p-2 rounded">
                        {rule.action}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6B7280] mb-1">Validation</div>
                      <div className="text-[#111827] font-mono text-xs bg-[#F1F5F9] p-2 rounded">
                        {rule.validation}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6B7280] mb-1">Stats</div>
                      <div className="text-[#111827] text-xs bg-[#F1F5F9] p-2 rounded">
                        <div>Executions: {rule.executionCount}</div>
                        <div>Success Rate: {rule.successRate}%</div>
                        <div>Status: {rule.status}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Execution Summary per Rule */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-4">Execution Summary</h2>
        {rulesData.length === 0 ? (
          <div className="text-center py-12 text-[#6B7280]">No rules loaded.</div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-4 gap-4 px-4 py-2 text-sm text-[#6B7280]">
              <div>Rule ID</div>
              <div className="text-right">Executions</div>
              <div className="text-right">Success Rate</div>
              <div className="text-right">Status</div>
            </div>
            {rulesData.map((rule) => (
              <div
                key={rule.id}
                className="grid grid-cols-4 gap-4 px-4 py-3 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB] text-sm"
              >
                <div className="text-[#111827] font-mono text-xs">{rule.id}</div>
                <div className="text-right text-[#111827]">{rule.executionCount ?? 0}</div>
                <div className="text-right">
                  <span className={`${(rule.successRate ?? 100) >= 80 ? "text-[#16A34A]" : "text-[#D97706]"}`}>
                    {rule.executionCount > 0 ? `${rule.successRate}%` : "—"}
                  </span>
                </div>
                <div className="text-right">
                  <span className={`px-2 py-0.5 text-xs rounded ${
                    rule.status === "monitoring" ? "bg-[#16A34A]/20 text-[#16A34A]" :
                    rule.status === "triggered"  ? "bg-[#D97706]/20 text-[#D97706]" :
                    "bg-[#6B7280]/20 text-[#6B7280]"
                  }`}>
                    {(rule.status || "unknown").replace("_", " ").toUpperCase()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        {rulesData.every(r => (r.executionCount ?? 0) === 0) && rulesData.length > 0 && (
          <div className="mt-4 text-center text-sm text-[#6B7280]">
            No executions yet. Rules trigger automatically when thresholds are exceeded.
          </div>
        )}
      </div>
    </div>
  );
}




