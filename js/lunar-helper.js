/* ============================================================
   lunar-helper.js — 农历/节气/节假日封装层
   依赖：lib/lunar.js（全局 Solar, Lunar, HolidayUtil）
   ============================================================ */

/**
 * 按月缓存的农历数据
 * key: "2026-07", value: { "2026-07-01": {...}, "2026-07-02": {...}, ... }
 */
var lunarCache = {};

/**
 * 获取一个月内所有日期的农历/节气/节日信息
 * @param {number} year - 公历年
 * @param {number} month - 公历月 (1-12)
 * @returns {object} 日期字符串到农历信息的映射
 */
function getMonthLunarData(year, month) {
  var key = year + '-' + String(month).padStart(2, '0');
  if (lunarCache[key]) return lunarCache[key];

  var data = {};
  // 计算需要覆盖的日期范围（日历显示 42 格，包含前后月的部分）
  var firstDay = new Date(year, month - 1, 1);
  var startDow = firstDay.getDay(); // 0=Sun
  var totalCells = 42; // 6 行 × 7 列

  // 计算起始日期（日历的第一个格子）
  var startDate = new Date(year, month - 1, 1 - startDow);

  for (var i = 0; i < totalCells; i++) {
    var d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    var dateStr = fmtDate(d);

    try {
      var solar = Solar.fromYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
      var lunar = solar.getLunar();

      // 农历信息
      var lunarDay = lunar.getDayInChinese();     // 初一~三十
      var lunarMonth = lunar.getMonthInChinese(); // 正~腊
      var lunarDayNum = lunar.getDay();           // 1-30

      // 是否为农历初一（显示月份）
      var isLunarFirst = (lunarDayNum === 1);

      // 节气
      var jieQi = lunar.getJieQi() || null;

      // 传统节日
      var festivals = lunar.getFestivals() || [];

      // 法定节假日（使用库内置数据，通过 CDN 更新保持最新）
      var holidayName = null;
      var isWorkDay = false;
      try {
        var holiday = HolidayUtil.getHoliday(d.getFullYear(), d.getMonth() + 1, d.getDate());
        if (holiday) {
          holidayName = holiday.getName() || null;
          isWorkDay = holiday.isWork() || false;
        }
      } catch (e) {
        // HolidayUtil 可能对某些年份不支持
      }

      // 确定显示内容和类型
      var displayText = lunarDay;
      var displayType = 'lunar'; // 'lunar' | 'rest' | 'work' | 'fest' | 'term-spring' | 'term-summer' | 'term-autumn' | 'term-winter'
      var isRestDay = false;

      // 按优先级：法定节假日 > 传统节日 > 调休上班 > 节气 > 农历
      if (holidayName && !isWorkDay) {
        displayText = holidayName;
        displayType = 'rest';
        isRestDay = true;
      } else if (isWorkDay) {
        // 调休上班日
        displayText = holidayName || '班';
        displayType = 'work';
      } else if (festivals.length > 0) {
        displayText = festivals[0];
        displayType = 'fest';
      } else if (jieQi) {
        displayText = jieQi;
        displayType = getTermSeasonType(jieQi);
      } else if (isLunarFirst) {
        displayText = lunarMonth + '月';
        displayType = 'lunar-first';
      }

      data[dateStr] = {
        lunarDay: lunarDay,
        lunarMonth: lunarMonth,
        lunarDayNum: lunarDayNum,
        isLunarFirst: isLunarFirst,
        jieQi: jieQi,
        festivals: festivals,
        holidayName: holidayName,
        isWorkDay: isWorkDay,
        isRestDay: isRestDay,
        displayText: displayText,
        displayType: displayType,
      };
    } catch (e) {
      // 农历计算失败时返回空数据
      data[dateStr] = {
        lunarDay: '',
        lunarMonth: '',
        lunarDayNum: 0,
        isLunarFirst: false,
        jieQi: null,
        festivals: [],
        holidayName: null,
        isWorkDay: false,
        isRestDay: false,
        displayText: '',
        displayType: 'lunar',
      };
    }
  }

  lunarCache[key] = data;
  return data;
}

/**
 * 获取当月的节气列表（用于节气信息栏）
 * @returns {Array<{name: string, day: number}>}
 */
function getMonthJieQi(year, month) {
  var data = getMonthLunarData(year, month);
  var result = [];
  for (var dateStr in data) {
    if (data[dateStr].jieQi) {
      var day = parseInt(dateStr.split('-')[2], 10);
      result.push({ name: data[dateStr].jieQi, day: day });
    }
  }
  // 按日期排序
  result.sort(function (a, b) { return a.day - b.day; });
  return result;
}

/**
 * 根据节气名返回季节类型（用于配色）
 */
function getTermSeasonType(jieQi) {
  var springTerms = ['立春', '雨水', '惊蛰', '春分', '清明', '谷雨'];
  var summerTerms = ['立夏', '小满', '芒种', '夏至', '小暑', '大暑'];
  var autumnTerms = ['立秋', '处暑', '白露', '秋分', '寒露', '霜降'];
  var winterTerms = ['立冬', '小雪', '大雪', '冬至', '小寒', '大寒'];

  if (springTerms.indexOf(jieQi) >= 0) return 'term-spring';
  if (summerTerms.indexOf(jieQi) >= 0) return 'term-summer';
  if (autumnTerms.indexOf(jieQi) >= 0) return 'term-autumn';
  if (winterTerms.indexOf(jieQi) >= 0) return 'term-winter';
  return 'term-spring';
}

/**
 * 清除农历缓存（切换年份跨度较大时调用）
 */
function clearLunarCache() {
  lunarCache = {};
}
