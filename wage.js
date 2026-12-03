// 시급·오늘 번 돈 계산 (브라우저와 Node 양쪽에서 사용)
(function (root) {
  function toMin(hhmm) {
    const [h, m] = String(hhmm || "0:0").split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function overlap(a1, a2, b1, b2) {
    return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
  }

  // 그 달의 근무일 수 (workdays: 0=일 ~ 6=토)
  function monthWorkdays(date, workdays) {
    const y = date.getFullYear(), m = date.getMonth();
    const last = new Date(y, m + 1, 0).getDate();
    let n = 0;
    for (let d = 1; d <= last; d++) {
      if (workdays.includes(new Date(y, m, d).getDay())) n++;
    }
    return n;
  }

  // 하루 실근무 분 (점심 제외)
  function dailyMinutes(s) {
    const start = toMin(s.start), end = toMin(s.end);
    return Math.max(0, end - start - overlap(start, end, toMin(s.lunchStart), toMin(s.lunchEnd)));
  }

  // 시급 = 월급 ÷ (이번 달 근무일 × 하루 근무시간)
  function hourlyWage(s, now) {
    const days = monthWorkdays(now, s.workdays);
    const hours = (days * dailyMinutes(s)) / 60;
    return hours > 0 ? Number(s.salary || 0) / hours : 0;
  }

  // 오늘 지금까지 일한 분 (초 단위까지)
  function workedMinutes(s, now) {
    if (!s.workdays.includes(now.getDay())) return 0;
    const cur = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const start = toMin(s.start), end = toMin(s.end);
    const total = overlap(start, end, start, cur);
    const lunch = overlap(toMin(s.lunchStart), toMin(s.lunchEnd), start, Math.min(cur, end));
    return Math.max(0, total - lunch);
  }

  function status(s, now, hourlyOverride) {
    const cur = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const start = toMin(s.start), end = toMin(s.end);
    const hourly = hourlyOverride != null ? hourlyOverride : hourlyWage(s, now);
    const earned = (hourly * workedMinutes(s, now)) / 60;
    let phase;
    if (!s.workdays.includes(now.getDay())) phase = "off";
    else if (cur < start) phase = "before";
    else if (cur >= end) phase = "done";
    else if (cur >= toMin(s.lunchStart) && cur < toMin(s.lunchEnd)) phase = "lunch";
    else phase = "work";
    return {
      phase, hourly, earned,
      toStart: Math.max(0, start - cur),
      toEnd: Math.max(0, end - cur),
      workdays: monthWorkdays(now, s.workdays),
      dailyHours: dailyMinutes(s) / 60,
    };
  }

  function daysToPayday(payday, now) {
    const y = now.getFullYear(), m = now.getMonth();
    const today = new Date(y, m, now.getDate());
    const clamp = (yy, mm) => Math.min(payday, new Date(yy, mm + 1, 0).getDate());
    let target = new Date(y, m, clamp(y, m));
    if (target < today) target = new Date(y, m + 1, clamp(y, m + 1));
    return Math.round((target - today) / 86400000);
  }

  const api = { toMin, monthWorkdays, dailyMinutes, hourlyWage, workedMinutes, status, daysToPayday };
  if (typeof module !== "undefined") module.exports = api;
  else root.Wage = api;
})(this);
