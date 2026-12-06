(() => {
  'use strict';

  const STORAGE_KEY = 'cadence_planner_v1';
  const DAILY_CAPACITY_MIN = 240;
  const FOCUS_SECONDS = 25 * 60;
  const BREAK_SECONDS = 5 * 60;

  const SUBJECT_COLORS = [
    '#2563EB',
    '#0F766E',
    '#7C3AED',
    '#B45309',
    '#BE185D',
    '#374151'
  ];

  const STUDY_DURATION_BY_DIFF = {
    1: 30,
    2: 40,
    3: 50,
    4: 60,
    5: 75
  };

  const REVIEW_OFFSETS = [
    { type: 'D1', offset: 1, baseMin: 20, label: 'Day 1 Review' },
    { type: 'D3', offset: 3, baseMin: 20, label: 'Day 3 Review' },
    { type: 'D7', offset: 7, baseMin: 25, label: 'Day 7 Review' }
  ];

  // ---------- Date Utilities (Local Timezone Safe) ----------
  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getTodayKey() {
    return toDateKey(new Date());
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(key, delta) {
    const dt = parseDateKey(key);
    dt.setDate(dt.getDate() + delta);
    return toDateKey(dt);
  }

  function diffDays(fromKey, toKey) {
    const a = parseDateKey(fromKey);
    const b = parseDateKey(toKey);
    return Math.round((b - a) / 86400000);
  }

  function formatShortDate(key) {
    const dt = parseDateKey(key);
    return dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
  }

  function formatWeekday(key) {
    const dt = parseDateKey(key);
    return dt.toLocaleDateString('en-US', { weekday: 'short' });
  }

  function formatHeaderDate(key) {
    const dt = parseDateKey(key);
    return dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: '2-digit',
      year: 'numeric'
    });
  }

  function uid(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ---------- Seed Data (4 Realistic University Subjects) ----------
  function createSeedState() {
    const today = getTodayKey();

    const subjects = [
      { id: 'sub_cs301', name: 'CS 301 · Operating Systems', examDate: addDays(today, 10), color: SUBJECT_COLORS[0] },
      { id: 'sub_math240', name: 'MATH 240 · Linear Algebra', examDate: addDays(today, 14), color: SUBJECT_COLORS[1] },
      { id: 'sub_econ205', name: 'ECON 205 · Macroeconomics', examDate: addDays(today, 19), color: SUBJECT_COLORS[2] },
      { id: 'sub_bio112', name: 'BIO 112 · Molecular Biology', examDate: addDays(today, 24), color: SUBJECT_COLORS[3] }
    ];

    const topics = [
      { id: 'top_os1', subjectId: 'sub_cs301', name: 'Virtual Memory & Page Replacement', difficulty: 5 },
      { id: 'top_os2', subjectId: 'sub_cs301', name: 'CPU Scheduling & Deadlocks', difficulty: 4 },
      { id: 'top_os3', subjectId: 'sub_cs301', name: 'File Systems & Disk I/O', difficulty: 3 },

      { id: 'top_la1', subjectId: 'sub_math240', name: 'Eigenvalues & Diagonalization', difficulty: 4 },
      { id: 'top_la2', subjectId: 'sub_math240', name: 'Singular Value Decomposition', difficulty: 5 },
      { id: 'top_la3', subjectId: 'sub_math240', name: 'Orthogonality & Gram-Schmidt', difficulty: 3 },

      { id: 'top_ec1', subjectId: 'sub_econ205', name: 'IS-LM & Aggregate Demand', difficulty: 3 },
      { id: 'top_ec2', subjectId: 'sub_econ205', name: 'Monetary Policy & Taylor Rule', difficulty: 2 },
      { id: 'top_ec3', subjectId: 'sub_econ205', name: 'Solow Growth Model', difficulty: 4 },

      { id: 'top_bi1', subjectId: 'sub_bio112', name: 'DNA Replication & Repair', difficulty: 4 },
      { id: 'top_bi2', subjectId: 'sub_bio112', name: 'Transcription & Gene Regulation', difficulty: 4 },
      { id: 'top_bi3', subjectId: 'sub_bio112', name: 'Signal Transduction Pathways', difficulty: 3 }
    ];

    const blocks = [
      // CS 301 - Topic 1 (Has missed study + missed D1 review for immediate recovery demo)
      { id: 'blk_1', topicId: 'top_os1', subjectId: 'sub_cs301', type: 'STUDY', scheduledDate: addDays(today, -2), durationMin: 75, completed: false },
      { id: 'blk_2', topicId: 'top_os1', subjectId: 'sub_cs301', type: 'D1', scheduledDate: addDays(today, -1), durationMin: 25, completed: false },
      { id: 'blk_3', topicId: 'top_os1', subjectId: 'sub_cs301', type: 'D3', scheduledDate: addDays(today, 1), durationMin: 25, completed: false },
      { id: 'blk_4', topicId: 'top_os1', subjectId: 'sub_cs301', type: 'D7', scheduledDate: addDays(today, 5), durationMin: 30, completed: false },

      // CS 301 - Topic 2 (D3 due today)
      { id: 'blk_5', topicId: 'top_os2', subjectId: 'sub_cs301', type: 'STUDY', scheduledDate: addDays(today, -3), durationMin: 60, completed: true },
      { id: 'blk_6', topicId: 'top_os2', subjectId: 'sub_cs301', type: 'D1', scheduledDate: addDays(today, -2), durationMin: 25, completed: true },
      { id: 'blk_7', topicId: 'top_os2', subjectId: 'sub_cs301', type: 'D3', scheduledDate: today, durationMin: 25, completed: false },
      { id: 'blk_8', topicId: 'top_os2', subjectId: 'sub_cs301', type: 'D7', scheduledDate: addDays(today, 4), durationMin: 30, completed: false },

      // CS 301 - Topic 3 (Study due today)
      { id: 'blk_9', topicId: 'top_os3', subjectId: 'sub_cs301', type: 'STUDY', scheduledDate: today, durationMin: 50, completed: false },
      { id: 'blk_10', topicId: 'top_os3', subjectId: 'sub_cs301', type: 'D1', scheduledDate: addDays(today, 1), durationMin: 20, completed: false },
      { id: 'blk_11', topicId: 'top_os3', subjectId: 'sub_cs301', type: 'D3', scheduledDate: addDays(today, 3), durationMin: 20, completed: false },
      { id: 'blk_12', topicId: 'top_os3', subjectId: 'sub_cs301', type: 'D7', scheduledDate: addDays(today, 7), durationMin: 25, completed: false },

      // MATH 240 - Topic 1 (Missed yesterday's study)
      { id: 'blk_13', topicId: 'top_la1', subjectId: 'sub_math240', type: 'STUDY', scheduledDate: addDays(today, -1), durationMin: 60, completed: false },
      { id: 'blk_14', topicId: 'top_la1', subjectId: 'sub_math240', type: 'D1', scheduledDate: addDays(today, 1), durationMin: 25, completed: false },
      { id: 'blk_15', topicId: 'top_la1', subjectId: 'sub_math240', type: 'D3', scheduledDate: addDays(today, 3), durationMin: 25, completed: false },
      { id: 'blk_16', topicId: 'top_la1', subjectId: 'sub_math240', type: 'D7', scheduledDate: addDays(today, 7), durationMin: 30, completed: false },

      // MATH 240 - Topic 2 (Upcoming)
      { id: 'blk_17', topicId: 'top_la2', subjectId: 'sub_math240', type: 'STUDY', scheduledDate: addDays(today, 2), durationMin: 75, completed: false },
      { id: 'blk_18', topicId: 'top_la2', subjectId: 'sub_math240', type: 'D1', scheduledDate: addDays(today, 3), durationMin: 25, completed: false },
      { id: 'blk_19', topicId: 'top_la2', subjectId: 'sub_math240', type: 'D3', scheduledDate: addDays(today, 5), durationMin: 25, completed: false },
      { id: 'blk_20', topicId: 'top_la2', subjectId: 'sub_math240', type: 'D7', scheduledDate: addDays(today, 9), durationMin: 30, completed: false },

      // MATH 240 - Topic 3 (Ahead)
      { id: 'blk_21', topicId: 'top_la3', subjectId: 'sub_math240', type: 'STUDY', scheduledDate: addDays(today, -4), durationMin: 50, completed: true },
      { id: 'blk_22', topicId: 'top_la3', subjectId: 'sub_math240', type: 'D1', scheduledDate: addDays(today, -3), durationMin: 20, completed: true },
      { id: 'blk_23', topicId: 'top_la3', subjectId: 'sub_math240', type: 'D3', scheduledDate: addDays(today, -1), durationMin: 20, completed: true },
      { id: 'blk_24', topicId: 'top_la3', subjectId: 'sub_math240', type: 'D7', scheduledDate: addDays(today, 3), durationMin: 25, completed: false },

      // ECON 205 - Topic 1 (Due today)
      { id: 'blk_25', topicId: 'top_ec1', subjectId: 'sub_econ205', type: 'STUDY', scheduledDate: today, durationMin: 50, completed: false },
      { id: 'blk_26', topicId: 'top_ec1', subjectId: 'sub_econ205', type: 'D1', scheduledDate: addDays(today, 1), durationMin: 20, completed: false },
      { id: 'blk_27', topicId: 'top_ec1', subjectId: 'sub_econ205', type: 'D3', scheduledDate: addDays(today, 3), durationMin: 20, completed: false },
      { id: 'blk_28', topicId: 'top_ec1', subjectId: 'sub_econ205', type: 'D7', scheduledDate: addDays(today, 7), durationMin: 25, completed: false },

      // ECON 205 - Topic 2 (D1 due today)
      { id: 'blk_29', topicId: 'top_ec2', subjectId: 'sub_econ205', type: 'STUDY', scheduledDate: addDays(today, -1), durationMin: 40, completed: true },
      { id: 'blk_30', topicId: 'top_ec2', subjectId: 'sub_econ205', type: 'D1', scheduledDate: today, durationMin: 20, completed: false },
      { id: 'blk_31', topicId: 'top_ec2', subjectId: 'sub_econ205', type: 'D3', scheduledDate: addDays(today, 2), durationMin: 20, completed: false },
      { id: 'blk_32', topicId: 'top_ec2', subjectId: 'sub_econ205', type: 'D7', scheduledDate: addDays(today, 6), durationMin: 25, completed: false },

      // ECON 205 - Topic 3 (Upcoming)
      { id: 'blk_33', topicId: 'top_ec3', subjectId: 'sub_econ205', type: 'STUDY', scheduledDate: addDays(today, 4), durationMin: 60, completed: false },
      { id: 'blk_34', topicId: 'top_ec3', subjectId: 'sub_econ205', type: 'D1', scheduledDate: addDays(today, 5), durationMin: 25, completed: false },
      { id: 'blk_35', topicId: 'top_ec3', subjectId: 'sub_econ205', type: 'D3', scheduledDate: addDays(today, 7), durationMin: 25, completed: false },
      { id: 'blk_36', topicId: 'top_ec3', subjectId: 'sub_econ205', type: 'D7', scheduledDate: addDays(today, 11), durationMin: 30, completed: false },

      // BIO 112 - Topic 1 (D3 due today)
      { id: 'blk_37', topicId: 'top_bi1', subjectId: 'sub_bio112', type: 'STUDY', scheduledDate: addDays(today, -3), durationMin: 60, completed: true },
      { id: 'blk_38', topicId: 'top_bi1', subjectId: 'sub_bio112', type: 'D1', scheduledDate: addDays(today, -2), durationMin: 25, completed: true },
      { id: 'blk_39', topicId: 'top_bi1', subjectId: 'sub_bio112', type: 'D3', scheduledDate: today, durationMin: 25, completed: false },
      { id: 'blk_40', topicId: 'top_bi1', subjectId: 'sub_bio112', type: 'D7', scheduledDate: addDays(today, 4), durationMin: 30, completed: false },

      // BIO 112 - Topic 2 (Upcoming)
      { id: 'blk_41', topicId: 'top_bi2', subjectId: 'sub_bio112', type: 'STUDY', scheduledDate: addDays(today, 2), durationMin: 60, completed: false },
      { id: 'blk_42', topicId: 'top_bi2', subjectId: 'sub_bio112', type: 'D1', scheduledDate: addDays(today, 3), durationMin: 25, completed: false },
      { id: 'blk_43', topicId: 'top_bi2', subjectId: 'sub_bio112', type: 'D3', scheduledDate: addDays(today, 5), durationMin: 25, completed: false },
      { id: 'blk_44', topicId: 'top_bi2', subjectId: 'sub_bio112', type: 'D7', scheduledDate: addDays(today, 9), durationMin: 30, completed: false },

      // BIO 112 - Topic 3 (Upcoming)
      { id: 'blk_45', topicId: 'top_bi3', subjectId: 'sub_bio112', type: 'STUDY', scheduledDate: addDays(today, 5), durationMin: 50, completed: false },
      { id: 'blk_46', topicId: 'top_bi3', subjectId: 'sub_bio112', type: 'D1', scheduledDate: addDays(today, 6), durationMin: 20, completed: false },
      { id: 'blk_47', topicId: 'top_bi3', subjectId: 'sub_bio112', type: 'D3', scheduledDate: addDays(today, 8), durationMin: 20, completed: false },
      { id: 'blk_48', topicId: 'top_bi3', subjectId: 'sub_bio112', type: 'D7', scheduledDate: addDays(today, 12), durationMin: 25, completed: false }
    ];

    return { subjects, topics, blocks };
  }

  // ---------- Application State ----------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.subjects) && Array.isArray(parsed.topics) && Array.isArray(parsed.blocks)) {
          return parsed;
        }
      }
    } catch (_) {
      // Fallback to seed data
    }
    const seed = createSeedState();
    saveState(seed);
    return seed;
  }

  function saveState(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  let state = loadState();
  let currentView = 'schedule';
  let selectedDateKey = getTodayKey();
  let revisionFilter = 'all';
  let activeFocusBlockId = null;

  // Pomodoro state
  let pomoMode = 'focus'; // 'focus' | 'break'
  let pomoTotalSec = FOCUS_SECONDS;
  let pomoRemainingSec = FOCUS_SECONDS;
  let pomoRunning = false;
  let pomoIntervalId = null;

  // ---------- Auto-Scheduler Engine ----------
  function getDayLoadMinutes(blocks, dateKey, onlyIncomplete = true) {
    return blocks.reduce((sum, b) => {
      if (b.scheduledDate !== dateKey) return sum;
      if (onlyIncomplete && b.completed) return sum;
      return sum + b.durationMin;
    }, 0);
  }

  function findBestSlot(blocks, startKey, endKey, durationMin) {
    const span = Math.max(0, diffDays(startKey, endKey));
    let bestUnderCap = null;
    let bestUnderScore = Infinity;
    let leastLoadedKey = startKey;
    let leastLoadVal = Infinity;

    for (let i = 0; i <= span; i++) {
      const candidate = addDays(startKey, i);
      const load = getDayLoadMinutes(blocks, candidate, true);

      if (load < leastLoadVal) {
        leastLoadVal = load;
        leastLoadedKey = candidate;
      }

      if (load + durationMin <= DAILY_CAPACITY_MIN) {
        // Prefer balanced load while gently favoring earlier days
        const score = load + i * 6;
        if (score < bestUnderScore) {
          bestUnderScore = score;
          bestUnderCap = candidate;
        }
      }
    }

    return bestUnderCap || leastLoadedKey;
  }

  function scheduleNewTopicBlocks(topic, subject, existingBlocks) {
    const today = getTodayKey();
    const examKey = subject.examDate >= today ? subject.examDate : addDays(today, 7);
    const totalDays = Math.max(1, diffDays(today, examKey));

    // Leave room before exam for spaced repetition if exam is > 7 days away
    const idealMaxStartOffset = totalDays > 8 ? totalDays - 7 : Math.max(0, totalDays - 1);
    const studyWindowEnd = addDays(today, idealMaxStartOffset);
    const studyDuration = STUDY_DURATION_BY_DIFF[topic.difficulty] || 50;

    const workingBlocks = [...existingBlocks];
    const studyDate = findBestSlot(workingBlocks, today, studyWindowEnd, studyDuration);

    const studyBlock = {
      id: uid('blk'),
      topicId: topic.id,
      subjectId: subject.id,
      type: 'STUDY',
      scheduledDate: studyDate,
      durationMin: studyDuration,
      completed: false
    };
    workingBlocks.push(studyBlock);

    const createdBlocks = [studyBlock];
    const extraDiffMin = topic.difficulty >= 4 ? 5 : 0;

    for (const rev of REVIEW_OFFSETS) {
      const reviewMin = rev.baseMin + extraDiffMin;
      let target = addDays(studyDate, rev.offset);
      if (target > examKey) {
        target = examKey;
      }
      if (target < today) {
        target = today;
      }

      // Check capacity on target; if overloaded and space exists up to examKey, nudge forward
      const targetLoad = getDayLoadMinutes(workingBlocks, target, true);
      let chosenReviewDate = target;
      if (targetLoad + reviewMin > DAILY_CAPACITY_MIN && target < examKey) {
        const nudgeEnd = addDays(target, 2) <= examKey ? addDays(target, 2) : examKey;
        chosenReviewDate = findBestSlot(workingBlocks, target, nudgeEnd, reviewMin);
      }

      const revBlock = {
        id: uid('blk'),
        topicId: topic.id,
        subjectId: subject.id,
        type: rev.type,
        scheduledDate: chosenReviewDate,
        durationMin: reviewMin,
        completed: false
      };
      workingBlocks.push(revBlock);
      createdBlocks.push(revBlock);
    }

    return createdBlocks;
  }

  function rebalanceUpcomingBlocks() {
    const today = getTodayKey();
    const subjectMap = getSubjectMap();
    const fixedBlocks = state.blocks.filter((b) => b.completed || b.scheduledDate < today);
    const upcomingIncomplete = state.blocks.filter((b) => !b.completed && b.scheduledDate >= today);

    const typeWeight = { STUDY: 0, D1: 1, D3: 2, D7: 3 };
    upcomingIncomplete.sort((a, b) => {
      const subA = subjectMap.get(a.subjectId);
      const subB = subjectMap.get(b.subjectId);
      const examA = subA ? subA.examDate : '9999-12-31';
      const examB = subB ? subB.examDate : '9999-12-31';
      if (examA !== examB) return examA.localeCompare(examB);
      if (a.topicId !== b.topicId) return a.topicId.localeCompare(b.topicId);
      return typeWeight[a.type] - typeWeight[b.type];
    });

    const placed = [...fixedBlocks];
    const studyDateByTopic = new Map();

    // Seed existing completed/past study dates
    for (const b of fixedBlocks) {
      if (b.type === 'STUDY') {
        studyDateByTopic.set(b.topicId, b.scheduledDate);
      }
    }

    for (const block of upcomingIncomplete) {
      const sub = subjectMap.get(block.subjectId);
      const examKey = sub && sub.examDate >= today ? sub.examDate : addDays(today, 10);

      if (block.type === 'STUDY') {
        const totalDays = Math.max(1, diffDays(today, examKey));
        const endOffset = totalDays > 8 ? totalDays - 7 : Math.max(0, totalDays - 1);
        const slot = findBestSlot(placed, today, addDays(today, endOffset), block.durationMin);
        block.scheduledDate = slot;
        studyDateByTopic.set(block.topicId, slot);
      } else {
        const offsetMap = { D1: 1, D3: 3, D7: 7 };
        const baseStudy = studyDateByTopic.get(block.topicId) || today;
        let ideal = addDays(baseStudy, offsetMap[block.type]);
        if (ideal < today) ideal = today;
        if (ideal > examKey) ideal = examKey;
        const nudgeEnd = addDays(ideal, 2) <= examKey ? addDays(ideal, 2) : examKey;
        block.scheduledDate = findBestSlot(placed, ideal, nudgeEnd, block.durationMin);
      }
      placed.push(block);
    }

    state.blocks = placed;
    saveState(state);
    renderAll();
    showToast(`Rebalanced ${upcomingIncomplete.length} upcoming blocks across days within ${DAILY_CAPACITY_MIN}m/day cap.`);
  }

  // ---------- Missed Task Recovery Engine ----------
  function getMissedBlocks() {
    const today = getTodayKey();
    return state.blocks.filter((b) => !b.completed && b.scheduledDate < today);
  }

  function rescheduleMissedBlocks() {
    const today = getTodayKey();
    const missed = getMissedBlocks();
    if (missed.length === 0) {
      showToast('No missed blocks to reschedule. Schedule is current.');
      return;
    }

    const subjectMap = getSubjectMap();
    const typeOrder = { STUDY: 0, D1: 1, D3: 2, D7: 3 };

    // Sort missed blocks: earliest exam first, then study before reviews, then oldest date
    missed.sort((a, b) => {
      const subA = subjectMap.get(a.subjectId);
      const subB = subjectMap.get(b.subjectId);
      const examA = subA ? subA.examDate : '9999-12-31';
      const examB = subB ? subB.examDate : '9999-12-31';
      if (examA !== examB) return examA.localeCompare(examB);
      if (typeOrder[a.type] !== typeOrder[b.type]) return typeOrder[a.type] - typeOrder[b.type];
      return a.scheduledDate.localeCompare(b.scheduledDate);
    });

    const movedDates = [];
    const rescheduledTopicStudyDates = new Map();

    for (const block of missed) {
      const sub = subjectMap.get(block.subjectId);
      const examKey = sub && sub.examDate >= today ? sub.examDate : addDays(today, 6);

      // Find earliest day >= today within capacity without overloading any single day
      const span = Math.max(0, diffDays(today, examKey));
      let chosenDay = null;
      let leastLoadedDay = today;
      let leastLoad = Infinity;

      for (let i = 0; i <= span; i++) {
        const candidate = addDays(today, i);
        // Exclude current block's old date (it's < today anyway)
        const currentLoad = getDayLoadMinutes(state.blocks, candidate, true);
        if (currentLoad < leastLoad) {
          leastLoad = currentLoad;
          leastLoadedDay = candidate;
        }
        if (currentLoad + block.durationMin <= DAILY_CAPACITY_MIN) {
          chosenDay = candidate;
          break;
        }
      }

      if (!chosenDay) {
        chosenDay = leastLoadedDay;
      }

      block.rescheduledFrom = block.scheduledDate;
      block.scheduledDate = chosenDay;
      movedDates.push(chosenDay);

      if (block.type === 'STUDY') {
        rescheduledTopicStudyDates.set(block.topicId, chosenDay);
      }
    }

    // Maintain spaced-repetition causality if a topic's STUDY moved later than its pending reviews
    for (const [topicId, newStudyDate] of rescheduledTopicStudyDates.entries()) {
      const topicBlocks = state.blocks.filter((b) => b.topicId === topicId && !b.completed && b.type !== 'STUDY');
      const sub = subjectMap.get(topicBlocks[0]?.subjectId);
      const examKey = sub && sub.examDate >= today ? sub.examDate : addDays(today, 7);
      const offsetMap = { D1: 1, D3: 3, D7: 7 };

      for (const rev of topicBlocks) {
        if (rev.scheduledDate <= newStudyDate) {
          let target = addDays(newStudyDate, offsetMap[rev.type]);
          if (target > examKey) target = examKey;
          const endWindow = addDays(target, 2) <= examKey ? addDays(target, 2) : examKey;
          rev.scheduledDate = findBestSlot(state.blocks, target, endWindow, rev.durationMin);
        }
      }
    }

    saveState(state);
    renderAll();

    movedDates.sort();
    const firstDate = formatShortDate(movedDates[0]);
    const lastDate = formatShortDate(movedDates[movedDates.length - 1]);
    const rangeLabel = firstDate === lastDate ? firstDate : `${firstDate} – ${lastDate}`;
    showToast(`Rescheduled ${missed.length} missed block${missed.length > 1 ? 's' : ''} into ${rangeLabel} (capped at ${DAILY_CAPACITY_MIN}m/day).`);
  }

  // ---------- Helpers ----------
  function getSubjectMap() {
    return new Map(state.subjects.map((s) => [s.id, s]));
  }

  function getTopicMap() {
    return new Map(state.topics.map((t) => [t.id, t]));
  }

  function formatBlockTypeLabel(type) {
    switch (type) {
      case 'STUDY': return 'Initial Study';
      case 'D1': return 'Day 1 Review';
      case 'D3': return 'Day 3 Review';
      case 'D7': return 'Day 7 Review';
      default: return type;
    }
  }

  function renderDifficultyBars(diff) {
    let html = '<span class="diff-bars" title="Difficulty ' + diff + '/5" aria-label="Difficulty ' + diff + ' of 5">';
    for (let i = 1; i <= 5; i++) {
      html += `<span class="diff-pip${i <= diff ? ' filled' : ''}"></span>`;
    }
    html += '</span>';
    return html;
  }

  function formatCountdown(examDate) {
    const days = diffDays(getTodayKey(), examDate);
    if (days < 0) return `Past ${Math.abs(days)}d`;
    if (days === 0) return 'Exam Today';
    return `T-${days}d`;
  }

  // ---------- Rendering ----------
  function renderSidebar() {
    const today = getTodayKey();
    const todayBlocks = state.blocks.filter((b) => b.scheduledDate === today && !b.completed);
    const pendingReviews = state.blocks.filter((b) => b.type !== 'STUDY' && !b.completed);

    document.getElementById('navCountSchedule').textContent = todayBlocks.length;
    document.getElementById('navCountSyllabus').textContent = state.topics.length;
    document.getElementById('navCountRevision').textContent = pendingReviews.length;

    const examListEl = document.getElementById('sidebarExamList');
    const sortedSubjects = [...state.subjects].sort((a, b) => a.examDate.localeCompare(b.examDate));

    if (sortedSubjects.length === 0) {
      examListEl.innerHTML = '<div class="exam-mini-row"><span class="exam-mini-text" style="color:var(--text-muted)">No subjects added</span></div>';
      return;
    }

    examListEl.innerHTML = sortedSubjects
      .map((sub) => {
        const days = diffDays(today, sub.examDate);
        const urgent = days >= 0 && days <= 10;
        const shortName = sub.name.split('·')[0].trim();
        return `
          <div class="exam-mini-row" title="${escapeHtml(sub.name)} · ${escapeHtml(sub.examDate)}">
            <span class="exam-mini-name">
              <span class="subject-dot" style="background-color:${sub.color}"></span>
              <span class="exam-mini-text">${escapeHtml(shortName)}</span>
            </span>
            <span class="exam-mini-days mono${urgent ? ' urgent' : ''}">${formatCountdown(sub.examDate)}</span>
          </div>
        `;
      })
      .join('');
  }

  function renderHeader() {
    const today = getTodayKey();
    document.getElementById('headerDateLabel').textContent = formatHeaderDate(today);

    const missedCount = getMissedBlocks().length;
    const badge = document.getElementById('missedCountBadge');
    const btn = document.getElementById('rescheduleMissedBtn');
    badge.textContent = missedCount;

    if (missedCount > 0) {
      btn.classList.add('has-missed');
      btn.disabled = false;
    } else {
      btn.classList.remove('has-missed');
      btn.disabled = false;
    }

    const titles = {
      schedule: { crumb: 'CADENCE / SCHEDULE', title: "Today's Schedule" },
      syllabus: { crumb: 'CADENCE / SYLLABUS', title: 'Syllabus Manager' },
      revision: { crumb: 'CADENCE / REVISION', title: 'Revision Queue' }
    };

    document.getElementById('pageBreadcrumb').textContent = titles[currentView].crumb;
    document.getElementById('pageTitle').textContent = titles[currentView].title;
  }

  function renderBlockRow(block, subjectMap, topicMap, options = {}) {
    const sub = subjectMap.get(block.subjectId);
    const topic = topicMap.get(block.topicId);
    if (!sub || !topic) return '';

    const isReview = block.type !== 'STUDY';
    const badgeClass = options.isMissed
      ? 'type-missed'
      : isReview
        ? 'type-review'
        : 'type-study';

    const isFocused = activeFocusBlockId === block.id;
    const typeLabel = formatBlockTypeLabel(block.type);
    const metaExtra = options.showDate
      ? `<span class="mono">${formatShortDate(block.scheduledDate)}</span>`
      : block.rescheduledFrom
        ? `<span class="mono">Moved from ${formatShortDate(block.rescheduledFrom)}</span>`
        : '';

    return `
      <div class="block-row${block.completed ? ' is-completed' : ''}" data-block-id="${block.id}">
        <button
          type="button"
          class="block-check${block.completed ? ' checked' : ''}"
          data-action="toggle-block"
          data-id="${block.id}"
          aria-label="Mark ${escapeHtml(topic.name)} ${typeLabel} as ${block.completed ? 'incomplete' : 'complete'}"
        >
          ${block.completed ? '<svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2L4.9 8.6L9.5 3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>' : ''}
        </button>

        <div class="block-main">
          <div class="block-top-line">
            <span class="block-topic">${escapeHtml(topic.name)}</span>
            <span class="type-badge ${badgeClass}">${escapeHtml(typeLabel)}</span>
          </div>
          <div class="block-sub-line">
            <span class="subject-tag">
              <span class="subject-dot" style="background-color:${sub.color}"></span>
              ${escapeHtml(sub.name)}
            </span>
            ${renderDifficultyBars(topic.difficulty)}
            ${metaExtra}
          </div>
        </div>

        <div class="block-right">
          <span class="block-duration mono">${block.durationMin}m</span>
          <span class="block-exam-cd mono">${formatCountdown(sub.examDate)}</span>
          <button
            type="button"
            class="focus-btn${isFocused ? ' active' : ''}"
            data-action="focus-block"
            data-id="${block.id}"
          >${isFocused ? 'Focusing' : 'Focus'}</button>
        </div>
      </div>
    `;
  }

  function renderScheduleView() {
    const today = getTodayKey();
    const subjectMap = getSubjectMap();
    const topicMap = getTopicMap();

    const missed = getMissedBlocks().sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
    const dayBlocks = state.blocks
      .filter((b) => b.scheduledDate === selectedDateKey)
      .sort((a, b) => Number(a.completed) - Number(b.completed) || a.type.localeCompare(b.type));

    const todayAll = state.blocks.filter((b) => b.scheduledDate === today);
    const todayDone = todayAll.filter((b) => b.completed).length;
    const todayPendingMin = todayAll.filter((b) => !b.completed).reduce((s, b) => s + b.durationMin, 0);
    const capacityPct = Math.min(100, Math.round((todayPendingMin / DAILY_CAPACITY_MIN) * 100));

    const upcomingExams = [...state.subjects]
      .filter((s) => s.examDate >= today)
      .sort((a, b) => a.examDate.localeCompare(b.examDate));
    const nextExam = upcomingExams[0];

    // Metrics Strip
    const metricsGrid = document.getElementById('scheduleMetricsGrid');
    metricsGrid.innerHTML = `
      <div class="metric-card">
        <span class="metric-label">Today's Queue</span>
        <span class="metric-value mono">${todayDone}/${todayAll.length}</span>
        <span class="metric-sub mono">${todayPendingMin}m remaining</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Missed Blocks</span>
        <span class="metric-value mono${missed.length > 0 ? ' is-warn' : ''}">${missed.length}</span>
        <span class="metric-sub">${missed.length > 0 ? 'Ready for recovery' : 'Zero overdue blocks'}</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Daily Capacity</span>
        <span class="metric-value mono">${capacityPct}%</span>
        <span class="metric-sub mono">${todayPendingMin}m / ${DAILY_CAPACITY_MIN}m cap</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Next Exam</span>
        <span class="metric-value mono is-accent">${nextExam ? formatCountdown(nextExam.examDate) : '--'}</span>
        <span class="metric-sub">${nextExam ? escapeHtml(nextExam.name.split('·')[0].trim()) : 'No upcoming exams'}</span>
      </div>
    `;

    // Missed Panel
    const missedPanel = document.getElementById('missedPanel');
    const missedList = document.getElementById('missedBlockList');
    if (missed.length > 0) {
      missedPanel.hidden = false;
      document.getElementById('missedPanelMeta').textContent = `${missed.length} unfinished block${missed.length > 1 ? 's' : ''} from prior days`;
      missedList.innerHTML = missed
        .map((b) => renderBlockRow(b, subjectMap, topicMap, { isMissed: true, showDate: true }))
        .join('');
    } else {
      missedPanel.hidden = true;
      missedList.innerHTML = '';
    }

    // Selected Day Queue
    const isToday = selectedDateKey === today;
    document.getElementById('selectedDayHeading').textContent = isToday
      ? "Today's Queue"
      : `Queue · ${formatWeekday(selectedDateKey)}, ${formatShortDate(selectedDateKey)}`;
    document.getElementById('jumpToTodayBtn').hidden = isToday;
    const totalDayMin = dayBlocks.reduce((s, b) => s + b.durationMin, 0);
    document.getElementById('todayQueueMeta').textContent = `${dayBlocks.length} block${dayBlocks.length === 1 ? '' : 's'} · ${totalDayMin}m`;

    const todayListEl = document.getElementById('todayBlockList');
    if (dayBlocks.length === 0) {
      todayListEl.innerHTML = '<div class="empty-state">No study or revision blocks scheduled for this day.</div>';
    } else {
      todayListEl.innerHTML = dayBlocks
        .map((b) => renderBlockRow(b, subjectMap, topicMap))
        .join('');
    }

    // 7-Day Load Distribution
    const weekGrid = document.getElementById('weekDistributionGrid');
    let weekHtml = '';
    for (let i = 0; i < 7; i++) {
      const dk = addDays(today, i);
      const dayItems = state.blocks.filter((b) => b.scheduledDate === dk && !b.completed);
      const mins = dayItems.reduce((s, b) => s + b.durationMin, 0);
      const pct = Math.min(100, Math.round((mins / DAILY_CAPACITY_MIN) * 100));
      const nearCap = mins >= DAILY_CAPACITY_MIN * 0.85;
      const isSelected = dk === selectedDateKey;
      weekHtml += `
        <button
          type="button"
          class="day-cell${i === 0 ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}"
          data-action="select-day"
          data-date="${dk}"
        >
          <div class="day-cell-head">
            <span class="day-cell-name">${i === 0 ? 'TODAY' : formatWeekday(dk).toUpperCase()}</span>
            <span class="mono">${dayItems.length}b</span>
          </div>
          <div class="day-cell-date mono">${formatShortDate(dk)}</div>
          <div class="day-load-bar">
            <div class="day-load-fill${nearCap ? ' near-cap' : ''}" style="width:${pct}%"></div>
          </div>
          <div class="day-cell-meta mono">${mins}m / ${DAILY_CAPACITY_MIN}m</div>
        </button>
      `;
    }
    weekGrid.innerHTML = weekHtml;
  }

  function renderSyllabusView() {
    const today = getTodayKey();
    const subjectSuggestions = document.getElementById('subjectSuggestions');
    subjectSuggestions.innerHTML = state.subjects
      .map((s) => `<option value="${escapeHtml(s.name)}"></option>`)
      .join('');

    const examInput = document.getElementById('inputExamDate');
    if (!examInput.value) {
      examInput.value = addDays(today, 14);
    }
    examInput.min = today;

    document.getElementById('syllabusSummaryMeta').textContent =
      `${state.subjects.length} subject${state.subjects.length === 1 ? '' : 's'} · ${state.topics.length} topic${state.topics.length === 1 ? '' : 's'}`;

    const container = document.getElementById('subjectsContainer');
    if (state.subjects.length === 0) {
      container.innerHTML = '<div class="empty-state">No subjects in your syllabus yet. Add a topic above to begin auto-scheduling.</div>';
      return;
    }

    const sortedSubjects = [...state.subjects].sort((a, b) => a.examDate.localeCompare(b.examDate));

    container.innerHTML = sortedSubjects
      .map((sub) => {
        const subTopics = state.topics.filter((t) => t.subjectId === sub.id);
        const subBlocks = state.blocks.filter((b) => b.subjectId === sub.id);
        const completedCount = subBlocks.filter((b) => b.completed).length;

        const rowsHtml = subTopics.length === 0
          ? `<tr><td colspan="4" class="empty-state">No topics added for this subject.</td></tr>`
          : subTopics
              .map((topic) => {
                const tBlocks = state.blocks
                  .filter((b) => b.topicId === topic.id)
                  .sort((a, b) => {
                    const order = { STUDY: 0, D1: 1, D3: 2, D7: 3 };
                    return order[a.type] - order[b.type];
                  });

                const pillsHtml = tBlocks
                  .map((b) => {
                    const isMissed = !b.completed && b.scheduledDate < today;
                    const cls = b.completed ? ' done' : isMissed ? ' missed' : '';
                    const shortType = b.type === 'STUDY' ? 'Study' : b.type;
                    return `<span class="mini-pill${cls}">${shortType} · ${formatShortDate(b.scheduledDate)}</span>`;
                  })
                  .join('');

                return `
                  <tr>
                    <td><strong>${escapeHtml(topic.name)}</strong></td>
                    <td>${renderDifficultyBars(topic.difficulty)} <span class="mono" style="margin-left:6px;font-size:11px;color:var(--text-muted)">${topic.difficulty}/5</span></td>
                    <td><div class="schedule-pills">${pillsHtml}</div></td>
                    <td style="text-align:right">
                      <button type="button" class="delete-btn" data-action="delete-topic" data-id="${topic.id}">Remove</button>
                    </td>
                  </tr>
                `;
              })
              .join('');

        return `
          <div class="subject-group">
            <div class="subject-group-head">
              <div class="subject-group-title">
                <span class="subject-dot" style="background-color:${sub.color}"></span>
                <span>${escapeHtml(sub.name)}</span>
              </div>
              <div class="subject-group-meta mono">
                <span>Exam: ${formatShortDate(sub.examDate)} (${formatCountdown(sub.examDate)})</span>
                <span>${completedCount}/${subBlocks.length} blocks done</span>
              </div>
            </div>
            <table class="topic-table">
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Difficulty</th>
                  <th>Auto-Scheduled Blocks (Study + Day 1, 3, 7)</th>
                  <th style="text-align:right">Action</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
      })
      .join('');
  }

  function renderRevisionView() {
    const today = getTodayKey();
    const subjectMap = getSubjectMap();
    const topicMap = getTopicMap();

    const allReviews = state.blocks.filter((b) => b.type !== 'STUDY');
    let filtered = allReviews;

    if (revisionFilter === 'completed') {
      filtered = allReviews.filter((b) => b.completed);
    } else if (revisionFilter !== 'all') {
      filtered = allReviews.filter((b) => !b.completed && b.type === revisionFilter);
    } else {
      filtered = allReviews.filter((b) => !b.completed);
    }

    filtered.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
    document.getElementById('revisionSummaryMeta').textContent = `${filtered.length} review block${filtered.length === 1 ? '' : 's'}`;

    const container = document.getElementById('revisionGroupsContainer');
    if (filtered.length === 0) {
      container.innerHTML = `
        <section class="panel">
          <div class="empty-state">No spaced-repetition blocks match this filter.</div>
        </section>
      `;
      return;
    }

    if (revisionFilter === 'completed') {
      container.innerHTML = `
        <section class="panel">
          <div class="panel-header">
            <div class="panel-title-group">
              <h2 class="panel-title">Completed Reviews</h2>
              <span class="panel-meta mono">${filtered.length} blocks</span>
            </div>
          </div>
          <div class="block-list">
            ${filtered.map((b) => renderBlockRow(b, subjectMap, topicMap, { showDate: true })).join('')}
          </div>
        </section>
      `;
      return;
    }

    const groups = [
      { key: 'overdue', title: 'Overdue Reviews', warn: true, items: [] },
      { key: 'today', title: 'Due Today', warn: false, items: [] },
      { key: 'soon', title: 'Next 3 Days', warn: false, items: [] },
      { key: 'later', title: 'Upcoming Horizon', warn: false, items: [] }
    ];

    for (const block of filtered) {
      const delta = diffDays(today, block.scheduledDate);
      if (delta < 0) groups[0].items.push(block);
      else if (delta === 0) groups[1].items.push(block);
      else if (delta <= 3) groups[2].items.push(block);
      else groups[3].items.push(block);
    }

    const activeGroups = groups.filter((g) => g.items.length > 0);
    container.innerHTML = activeGroups
      .map((g) => `
        <section class="panel${g.warn ? ' missed-panel' : ''}">
          <div class="panel-header">
            <div class="panel-title-group">
              ${g.warn ? '<span class="panel-dot panel-dot-warn" aria-hidden="true"></span>' : ''}
              <h2 class="panel-title">${g.title}</h2>
              <span class="panel-meta mono">${g.items.length} block${g.items.length === 1 ? '' : 's'}</span>
            </div>
          </div>
          <div class="block-list">
            ${g.items.map((b) => renderBlockRow(b, subjectMap, topicMap, { isMissed: g.warn, showDate: true })).join('')}
          </div>
        </section>
      `)
      .join('');
  }

  function renderAll() {
    renderSidebar();
    renderHeader();
    renderScheduleView();
    renderSyllabusView();
    renderRevisionView();
    renderPomodoro();
  }

  // ---------- View Navigation ----------
  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    renderHeader();
    closeMobileSidebar();
  }

  // ---------- Mobile Sidebar Drawer ----------
  function openMobileSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarBackdrop').classList.add('open');
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
  }

  // ---------- Toast Notification ----------
  let toastTimeoutId = null;
  function showToast(message) {
    const toast = document.getElementById('statusToast');
    toast.textContent = message;
    toast.hidden = false;
    if (toastTimeoutId) clearTimeout(toastTimeoutId);
    toastTimeoutId = setTimeout(() => {
      toast.hidden = true;
    }, 5000);
  }

  // ---------- Pomodoro Logic ----------
  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function renderPomodoro() {
    const displayStr = formatTime(pomoRemainingSec);
    document.getElementById('pomodoroDisplay').textContent = displayStr;
    document.getElementById('mobileTimerDisplay').textContent = displayStr;

    const pct = Math.max(0, Math.min(100, ((pomoTotalSec - pomoRemainingSec) / pomoTotalSec) * 100));
    document.getElementById('pomodoroProgress').style.width = `${pct}%`;

    const toggleBtn = document.getElementById('pomodoroToggleBtn');
    toggleBtn.textContent = pomoRunning ? 'Pause' : 'Start';

    const card = document.querySelector('.pomodoro-card');
    card.classList.toggle('is-running', pomoRunning);
    document.getElementById('mobileTimerDot').classList.toggle('running', pomoRunning);

    document.getElementById('modeFocusBtn').classList.toggle('active', pomoMode === 'focus');
    document.getElementById('modeBreakBtn').classList.toggle('active', pomoMode === 'break');

    const labelEl = document.getElementById('pomodoroTaskLabel');
    if (activeFocusBlockId) {
      const blk = state.blocks.find((b) => b.id === activeFocusBlockId);
      const topic = blk ? state.topics.find((t) => t.id === blk.topicId) : null;
      labelEl.textContent = topic ? `${topic.name} (${formatBlockTypeLabel(blk.type)})` : 'No active block selected';
    } else {
      labelEl.textContent = pomoMode === 'focus' ? '25m deep work session' : '5m recovery break';
    }
  }

  function setPomodoroMode(mode) {
    stopPomodoroInterval();
    pomoMode = mode;
    pomoTotalSec = mode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS;
    pomoRemainingSec = pomoTotalSec;
    pomoRunning = false;
    renderPomodoro();
  }

  function stopPomodoroInterval() {
    if (pomoIntervalId !== null) {
      clearInterval(pomoIntervalId);
      pomoIntervalId = null;
    }
  }

  function togglePomodoro() {
    if (pomoRunning) {
      stopPomodoroInterval();
      pomoRunning = false;
      renderPomodoro();
      return;
    }

    pomoRunning = true;
    pomoIntervalId = setInterval(() => {
      if (pomoRemainingSec > 0) {
        pomoRemainingSec -= 1;
        renderPomodoro();
      } else {
        stopPomodoroInterval();
        pomoRunning = false;
        const finishedMode = pomoMode;
        const nextMode = finishedMode === 'focus' ? 'break' : 'focus';
        setPomodoroMode(nextMode);
        showToast(
          finishedMode === 'focus'
            ? 'Focus session complete. Switched to 5-minute break.'
            : 'Break complete. Ready for next 25-minute focus block.'
        );
      }
    }, 1000);
    renderPomodoro();
  }

  function resetPomodoro() {
    stopPomodoroInterval();
    pomoRunning = false;
    pomoRemainingSec = pomoTotalSec;
    renderPomodoro();
  }

  // ---------- Actions & Event Listeners ----------
  function handleFormSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('formError');
    errEl.hidden = true;

    const subjectName = document.getElementById('inputSubject').value.trim();
    const topicName = document.getElementById('inputTopic').value.trim();
    const difficulty = Number(document.getElementById('inputDifficulty').value) || 3;
    const examDate = document.getElementById('inputExamDate').value;
    const today = getTodayKey();

    if (!subjectName || !topicName || !examDate) {
      errEl.textContent = 'Please complete subject, topic name, and exam date.';
      errEl.hidden = false;
      return;
    }

    if (examDate < today) {
      errEl.textContent = 'Exam date must be today or in the future.';
      errEl.hidden = false;
      return;
    }

    let subject = state.subjects.find((s) => s.name.toLowerCase() === subjectName.toLowerCase());
    if (!subject) {
      subject = {
        id: uid('sub'),
        name: subjectName,
        examDate,
        color: SUBJECT_COLORS[state.subjects.length % SUBJECT_COLORS.length]
      };
      state.subjects.push(subject);
    } else if (subject.examDate !== examDate) {
      subject.examDate = examDate;
    }

    const topic = {
      id: uid('top'),
      subjectId: subject.id,
      name: topicName,
      difficulty: Math.min(5, Math.max(1, difficulty))
    };
    state.topics.push(topic);

    const newBlocks = scheduleNewTopicBlocks(topic, subject, state.blocks);
    state.blocks.push(...newBlocks);
    saveState(state);

    document.getElementById('inputTopic').value = '';
    renderAll();

    const studyBlk = newBlocks.find((b) => b.type === 'STUDY');
    showToast(`Added "${topic.name}" — Initial study on ${formatShortDate(studyBlk.scheduledDate)} plus Day 1, Day 3, Day 7 reviews.`);
  }

  function toggleBlockCompletion(blockId) {
    const blk = state.blocks.find((b) => b.id === blockId);
    if (!blk) return;
    blk.completed = !blk.completed;
    saveState(state);
    renderAll();
  }

  function focusOnBlock(blockId) {
    activeFocusBlockId = activeFocusBlockId === blockId ? null : blockId;
    if (activeFocusBlockId && !pomoRunning && pomoMode !== 'focus') {
      setPomodoroMode('focus');
    } else {
      renderPomodoro();
    }
    renderScheduleView();
    renderRevisionView();
  }

  function deleteTopic(topicId) {
    const topic = state.topics.find((t) => t.id === topicId);
    if (!topic) return;
    const subjectId = topic.subjectId;

    state.topics = state.topics.filter((t) => t.id !== topicId);
    state.blocks = state.blocks.filter((b) => b.topicId !== topicId);

    // Clean up empty subject if no topics remain
    if (!state.topics.some((t) => t.subjectId === subjectId)) {
      state.subjects = state.subjects.filter((s) => s.id !== subjectId);
    }

    if (activeFocusBlockId && !state.blocks.some((b) => b.id === activeFocusBlockId)) {
      activeFocusBlockId = null;
    }

    saveState(state);
    renderAll();
    showToast(`Removed topic "${topic.name}" and its scheduled blocks.`);
  }

  function bindEvents() {
    // Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Mobile drawer
    document.getElementById('mobileMenuBtn').addEventListener('click', openMobileSidebar);
    document.getElementById('sidebarCloseBtn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileSidebar);
    document.getElementById('mobileTimerPill').addEventListener('click', openMobileSidebar);

    // Header actions
    document.getElementById('rescheduleMissedBtn').addEventListener('click', rescheduleMissedBlocks);
    document.getElementById('rescheduleMissedInlineBtn').addEventListener('click', rescheduleMissedBlocks);
    document.getElementById('quickAddTopicBtn').addEventListener('click', () => {
      switchView('syllabus');
      document.getElementById('inputSubject').focus();
    });

    document.getElementById('jumpToTodayBtn').addEventListener('click', () => {
      selectedDateKey = getTodayKey();
      renderScheduleView();
    });

    // Syllabus form
    document.getElementById('syllabusForm').addEventListener('submit', handleFormSubmit);

    document.getElementById('inputSubject').addEventListener('input', (e) => {
      const val = e.target.value.trim().toLowerCase();
      const match = state.subjects.find((s) => s.name.toLowerCase() === val);
      if (match) {
        document.getElementById('inputExamDate').value = match.examDate;
      }
    });

    document.getElementById('difficultySelector').addEventListener('click', (e) => {
      const btn = e.target.closest('.diff-btn');
      if (!btn) return;
      const val = btn.dataset.val;
      document.getElementById('inputDifficulty').value = val;
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });

    document.getElementById('rebalanceBtn').addEventListener('click', rebalanceUpcomingBlocks);
    document.getElementById('resetDemoBtn').addEventListener('click', () => {
      state = createSeedState();
      selectedDateKey = getTodayKey();
      activeFocusBlockId = null;
      saveState(state);
      renderAll();
      showToast('Restored default 4-subject university syllabus and schedule.');
    });

    // Revision filter pills
    document.getElementById('revisionFilterBar').addEventListener('click', (e) => {
      const pill = e.target.closest('.filter-pill');
      if (!pill) return;
      revisionFilter = pill.dataset.filter;
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
      renderRevisionView();
    });

    // Pomodoro controls
    document.getElementById('pomodoroToggleBtn').addEventListener('click', togglePomodoro);
    document.getElementById('pomodoroResetBtn').addEventListener('click', resetPomodoro);
    document.getElementById('modeFocusBtn').addEventListener('click', () => setPomodoroMode('focus'));
    document.getElementById('modeBreakBtn').addEventListener('click', () => setPomodoroMode('break'));

    // Delegated block & table actions
    document.querySelector('.main-content').addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;

      const action = actionEl.dataset.action;
      if (action === 'toggle-block') {
        toggleBlockCompletion(actionEl.dataset.id);
      } else if (action === 'focus-block') {
        focusOnBlock(actionEl.dataset.id);
      } else if (action === 'select-day') {
        selectedDateKey = actionEl.dataset.date;
        renderScheduleView();
      } else if (action === 'delete-topic') {
        deleteTopic(actionEl.dataset.id);
      }
    });
  }

  // ---------- Init ----------
  bindEvents();
  renderAll();
})();
