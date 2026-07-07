const algorithmSelect = document.querySelector("#algorithmSelect");
const quantumField = document.querySelector("#quantumField");
const quantumInput = document.querySelector("#quantumInput");
const priorityOrderField = document.querySelector("#priorityOrderField");
const priorityOrder = document.querySelector("#priorityOrder");
const addProcessBtn = document.querySelector("#addProcessBtn");
const demoBtn = document.querySelector("#demoBtn");
const runBtn = document.querySelector("#runBtn");
const processBody = document.querySelector("#processBody");
const metricsBody = document.querySelector("#metricsBody");
const gantt = document.querySelector("#gantt");
const summaryText = document.querySelector("#summaryText");
const averageText = document.querySelector("#averageText");
const inputHint = document.querySelector("#inputHint");
const priorityHeader = document.querySelector("#priorityHeader");

const colors = ["#256f68", "#7a5cdd", "#b54708", "#027a48", "#175cd3", "#c11574", "#7f56d9", "#0e7490"];

let processCounter = 0;

function addProcess(process = {}) {
  processCounter += 1;
  const isDemoProcess = Object.keys(process).length > 0;
  const row = document.createElement("tr");
  row.innerHTML = `
    <td><input class="pid" type="text" value="${process.pid ?? (isDemoProcess ? `P${processCounter}` : "")}" placeholder="P${processCounter}" aria-label="Process ID"></td>
    <td><input class="arrival" type="number" min="0" value="${process.arrival ?? ""}" placeholder="0" aria-label="Arrival time"></td>
    <td><input class="burst" type="number" min="1" value="${process.burst ?? ""}" placeholder="1" aria-label="Burst time"></td>
    <td class="priority-col"><input class="priority" type="number" value="${process.priority ?? ""}" placeholder="${processCounter}" aria-label="Priority"></td>
    <td><button class="remove" type="button" aria-label="Remove process">x</button></td>
  `;
  row.querySelector(".remove").addEventListener("click", () => {
    row.remove();
    if (!processBody.children.length) addProcess();
  });
  processBody.appendChild(row);
  updateDynamicFields();
}

function getProcesses() {
  return [...processBody.querySelectorAll("tr")].map((row, index) => {
    const arrivalValue = row.querySelector(".arrival").value;
    const burstValue = row.querySelector(".burst").value;
    const priorityValue = row.querySelector(".priority").value;

    return {
      id: row.querySelector(".pid").value.trim() || `P${index + 1}`,
      arrival: arrivalValue === "" ? NaN : Number(arrivalValue),
      burst: burstValue === "" ? NaN : Number(burstValue),
      priority: priorityValue === "" ? NaN : Number(priorityValue),
      order: index,
    };
  });
}

function validate(processes) {
  if (!processes.length) return "Add at least one process.";
  for (const process of processes) {
    if (!Number.isFinite(process.arrival) || process.arrival < 0) return "Arrival time must be 0 or more.";
    if (!Number.isFinite(process.burst) || process.burst <= 0) return "Burst time must be greater than 0.";
    if (needsQueueInput() && !Number.isFinite(process.priority)) return needsQueueLevel() ? "Queue must be a number." : "Priority must be a number.";
  }
  if (needsQuantum() && (!Number.isFinite(Number(quantumInput.value)) || Number(quantumInput.value) <= 0)) {
    return "Time quantum must be greater than 0.";
  }
  return "";
}

function needsPriority() {
  return algorithmSelect.value.includes("priority");
}

function needsQueueLevel() {
  return algorithmSelect.value === "mlq";
}

function needsQueueInput() {
  return needsPriority() || needsQueueLevel();
}

function needsQuantum() {
  return algorithmSelect.value === "rr" || algorithmSelect.value === "mlfq";
}

function updateDynamicFields() {
  const algorithm = algorithmSelect.value;
  quantumField.classList.toggle("hidden", !needsQuantum());
  priorityOrderField.classList.toggle("hidden", !needsPriority());
  document.querySelectorAll(".priority-col").forEach((cell) => cell.classList.toggle("hidden", !needsQueueInput()));
  priorityHeader.textContent = needsQueueLevel() ? "Queue" : "Priority";
  inputHint.textContent = needsPriority()
    ? "Arrival, burst, and priority are required."
    : needsQueueLevel()
      ? "Arrival, burst, and queue number are required. Lower queue number runs first."
      : algorithm === "rr" || algorithm === "mlfq"
        ? "Arrival, burst, and time quantum are required."
        : "Arrival time and burst time are required.";
}

function comparePriority(a, b) {
  return priorityOrder.value === "low" ? a.priority - b.priority : b.priority - a.priority;
}

function cloneProcesses(processes) {
  return processes.map((process) => ({
    ...process,
    remaining: process.burst,
    completion: 0,
    firstStart: null,
  }));
}

function pushSegment(timeline, id, start, end) {
  if (end <= start) return;
  const previous = timeline[timeline.length - 1];
  if (previous && previous.id === id && previous.end === start) {
    previous.end = end;
    return;
  }
  timeline.push({ id, start, end });
}

function finalResult(processes, timeline) {
  const rows = processes
    .map((process) => {
      const turnaround = process.completion - process.arrival;
      const waiting = turnaround - process.burst;
      const response = (process.firstStart ?? process.arrival) - process.arrival;
      return { ...process, turnaround, waiting, response };
    })
    .sort((a, b) => a.order - b.order);

  return { timeline, rows };
}

function scheduleNonPreemptive(processes, picker) {
  const jobs = cloneProcesses(processes);
  const done = new Set();
  const timeline = [];
  let time = Math.min(...jobs.map((job) => job.arrival));

  while (done.size < jobs.length) {
    const ready = jobs.filter((job) => !done.has(job.order) && job.arrival <= time);
    if (!ready.length) {
      const nextArrival = Math.min(...jobs.filter((job) => !done.has(job.order)).map((job) => job.arrival));
      pushSegment(timeline, "Idle", time, nextArrival);
      time = nextArrival;
      continue;
    }

    const current = picker(ready);
    current.firstStart = time;
    pushSegment(timeline, current.id, time, time + current.burst);
    time += current.burst;
    current.completion = time;
    done.add(current.order);
  }

  return finalResult(jobs, timeline);
}

function fcfs(processes) {
  return scheduleNonPreemptive(processes, (ready) =>
    ready.slice().sort((a, b) => a.arrival - b.arrival || a.order - b.order)[0],
  );
}

function sjf(processes) {
  return scheduleNonPreemptive(processes, (ready) =>
    ready.slice().sort((a, b) => a.burst - b.burst || a.arrival - b.arrival || a.order - b.order)[0],
  );
}

function prioritySchedule(processes) {
  return scheduleNonPreemptive(processes, (ready) =>
    ready.slice().sort((a, b) => comparePriority(a, b) || a.arrival - b.arrival || a.order - b.order)[0],
  );
}

function srtf(processes) {
  return schedulePreemptive(processes, (ready) =>
    ready.slice().sort((a, b) => a.remaining - b.remaining || a.arrival - b.arrival || a.order - b.order)[0],
  );
}

function priorityPreemptive(processes) {
  return schedulePreemptive(processes, (ready) =>
    ready.slice().sort((a, b) => comparePriority(a, b) || a.arrival - b.arrival || a.order - b.order)[0],
  );
}

function schedulePreemptive(processes, picker) {
  const jobs = cloneProcesses(processes);
  const timeline = [];
  let completed = 0;
  let time = Math.min(...jobs.map((job) => job.arrival));

  while (completed < jobs.length) {
    const ready = jobs.filter((job) => job.arrival <= time && job.remaining > 0);
    if (!ready.length) {
      const future = jobs.filter((job) => job.remaining > 0).map((job) => job.arrival);
      const nextArrival = Math.min(...future);
      pushSegment(timeline, "Idle", time, nextArrival);
      time = nextArrival;
      continue;
    }

    const current = picker(ready);
    if (current.firstStart === null) current.firstStart = time;
    pushSegment(timeline, current.id, time, time + 1);
    current.remaining -= 1;
    time += 1;
    if (current.remaining === 0) {
      current.completion = time;
      completed += 1;
    }
  }

  return finalResult(jobs, timeline);
}

function roundRobin(processes) {
  const jobs = cloneProcesses(processes).sort((a, b) => a.arrival - b.arrival || a.order - b.order);
  const timeline = [];
  const queue = [];
  const quantum = Number(quantumInput.value);
  let time = Math.min(...jobs.map((job) => job.arrival));
  let index = 0;
  let completed = 0;

  const enqueueArrivals = () => {
    while (index < jobs.length && jobs[index].arrival <= time) {
      queue.push(jobs[index]);
      index += 1;
    }
  };

  enqueueArrivals();
  while (completed < jobs.length) {
    if (!queue.length) {
      const nextArrival = jobs[index].arrival;
      pushSegment(timeline, "Idle", time, nextArrival);
      time = nextArrival;
      enqueueArrivals();
      continue;
    }

    const current = queue.shift();
    if (current.firstStart === null) current.firstStart = time;
    const slice = Math.min(quantum, current.remaining);
    pushSegment(timeline, current.id, time, time + slice);
    current.remaining -= slice;
    time += slice;
    enqueueArrivals();

    if (current.remaining > 0) {
      queue.push(current);
    } else {
      current.completion = time;
      completed += 1;
    }
  }

  return finalResult(jobs, timeline);
}


function multilevelQueue(processes) {
  const jobs = cloneProcesses(processes).sort((a, b) => a.arrival - b.arrival || a.order - b.order);
  const timeline = [];
  const queues = new Map();
  const quantums = new Map([[1, 2], [2, 4]]);
  let time = Math.min(...jobs.map((job) => job.arrival));
  let index = 0;
  let completed = 0;

  const enqueueArrivals = () => {
    while (index < jobs.length && jobs[index].arrival <= time) {
      const level = Math.max(1, Math.trunc(jobs[index].priority));
      jobs[index].queueLevel = level;
      if (!queues.has(level)) queues.set(level, []);
      queues.get(level).push(jobs[index]);
      index += 1;
    }
  };

  const nextQueueLevel = () => [...queues.keys()].filter((level) => queues.get(level).length > 0).sort((a, b) => a - b)[0];

  enqueueArrivals();
  while (completed < jobs.length) {
    const level = nextQueueLevel();
    if (level === undefined) {
      const nextArrival = jobs[index].arrival;
      pushSegment(timeline, "Idle", time, nextArrival);
      time = nextArrival;
      enqueueArrivals();
      continue;
    }

    const current = queues.get(level).shift();
    if (current.firstStart === null) current.firstStart = time;
    const quantum = quantums.get(level) ?? current.remaining;
    const slice = Math.min(quantum, current.remaining);
    pushSegment(timeline, `${current.id} Q${level}`, time, time + slice);
    current.remaining -= slice;
    time += slice;
    enqueueArrivals();

    if (current.remaining > 0) {
      queues.get(level).push(current);
    } else {
      current.completion = time;
      completed += 1;
    }
  }

  return finalResult(jobs, timeline);
}

function multilevelFeedbackQueue(processes) {
  const jobs = cloneProcesses(processes).sort((a, b) => a.arrival - b.arrival || a.order - b.order);
  const timeline = [];
  const baseQuantum = Number(quantumInput.value);
  const quantums = [baseQuantum, baseQuantum * 2, Number.POSITIVE_INFINITY];
  const queues = [[], [], []];
  let time = Math.min(...jobs.map((job) => job.arrival));
  let index = 0;
  let completed = 0;

  const enqueueArrivals = () => {
    while (index < jobs.length && jobs[index].arrival <= time) {
      jobs[index].queueLevel = 0;
      queues[0].push(jobs[index]);
      index += 1;
    }
  };

  const nextLevel = () => queues.findIndex((queue) => queue.length > 0);

  enqueueArrivals();
  while (completed < jobs.length) {
    const level = nextLevel();
    if (level === -1) {
      const nextArrival = jobs[index].arrival;
      pushSegment(timeline, "Idle", time, nextArrival);
      time = nextArrival;
      enqueueArrivals();
      continue;
    }

    const current = queues[level].shift();
    if (current.firstStart === null) current.firstStart = time;
    const slice = Math.min(quantums[level], current.remaining);
    pushSegment(timeline, `${current.id} Q${level + 1}`, time, time + slice);
    current.remaining -= slice;
    time += slice;
    enqueueArrivals();

    if (current.remaining > 0) {
      const nextQueue = Math.min(level + 1, queues.length - 1);
      current.queueLevel = nextQueue;
      queues[nextQueue].push(current);
    } else {
      current.completion = time;
      completed += 1;
    }
  }

  return finalResult(jobs, timeline);
}
function resetOutput() {
  gantt.className = "gantt empty";
  gantt.textContent = "No schedule yet";
  metricsBody.innerHTML = "";
  averageText.textContent = "";
  summaryText.textContent = "Run an algorithm to see results.";
}
function runSelectedAlgorithm() {
  const processes = getProcesses();
  const error = validate(processes);
  if (error) {
    summaryText.textContent = error;
    return;
  }

  const algorithms = {
    fcfs,
    sjf,
    srtf,
    priority: prioritySchedule,
    "priority-preemptive": priorityPreemptive,
    rr: roundRobin,
    mlq: multilevelQueue,
    mlfq: multilevelFeedbackQueue,
  };

  renderResult(algorithms[algorithmSelect.value](processes));
}

function renderResult(result) {
  renderGantt(result.timeline);
  renderMetrics(result.rows);

  const totalTime = result.timeline[result.timeline.length - 1]?.end ?? 0;
  const busyTime = result.timeline.filter((item) => item.id !== "Idle").reduce((sum, item) => sum + item.end - item.start, 0);
  const utilization = totalTime ? ((busyTime / totalTime) * 100).toFixed(1) : "0.0";
  summaryText.textContent = `Total time ${totalTime} | CPU utilization ${utilization}%`;
}

function renderGantt(timeline) {
  gantt.className = "gantt";
  gantt.innerHTML = "";
  const total = Math.max(1, timeline[timeline.length - 1]?.end ?? 1);
  const colorMap = new Map();

  timeline.forEach((item) => {
    if (!colorMap.has(item.id)) colorMap.set(item.id, colors[colorMap.size % colors.length]);
    const slot = document.createElement("div");
    slot.className = `slot${item.id === "Idle" ? " idle" : ""}`;
    const slotWidth = Math.max(64, ((item.end - item.start) / total) * 1000);
    slot.style.flex = `0 0 ${slotWidth}px`;
    slot.style.background = item.id === "Idle" ? "" : colorMap.get(item.id);
    slot.innerHTML = `<strong>${item.id}</strong><span class="start">${item.start}</span><span class="end">${item.end}</span>`;
    gantt.appendChild(slot);
  });
}

function renderMetrics(rows) {
  metricsBody.innerHTML = rows
    .map(
      (row) => `
      <tr>
        <td>${row.id}</td>
        <td>${row.completion}</td>
        <td>${row.turnaround}</td>
        <td>${row.waiting}</td>
        <td>${row.response}</td>
      </tr>
    `,
    )
    .join("");

  const avgWaiting = average(rows, "waiting");
  const avgTurnaround = average(rows, "turnaround");
  const avgResponse = average(rows, "response");
  averageText.textContent = `Avg WT ${avgWaiting} | Avg TAT ${avgTurnaround} | Avg RT ${avgResponse}`;
}

function average(rows, key) {
  return (rows.reduce((sum, row) => sum + row[key], 0) / rows.length).toFixed(2);
}

function loadDemo() {
  const demos = {
    fcfs: [
      { pid: "P1", arrival: 0, burst: 5 },
      { pid: "P2", arrival: 1, burst: 3 },
      { pid: "P3", arrival: 2, burst: 8 },
      { pid: "P4", arrival: 3, burst: 6 },
    ],
    sjf: [
      { pid: "P1", arrival: 0, burst: 7 },
      { pid: "P2", arrival: 2, burst: 4 },
      { pid: "P3", arrival: 4, burst: 1 },
      { pid: "P4", arrival: 5, burst: 4 },
    ],
    srtf: [
      { pid: "P1", arrival: 0, burst: 8 },
      { pid: "P2", arrival: 1, burst: 4 },
      { pid: "P3", arrival: 2, burst: 2 },
      { pid: "P4", arrival: 3, burst: 1 },
    ],
    priority: [
      { pid: "P1", arrival: 0, burst: 10, priority: 3 },
      { pid: "P2", arrival: 1, burst: 4, priority: 1 },
      { pid: "P3", arrival: 2, burst: 5, priority: 4 },
      { pid: "P4", arrival: 3, burst: 3, priority: 2 },
    ],
    "priority-preemptive": [
      { pid: "P1", arrival: 0, burst: 7, priority: 3 },
      { pid: "P2", arrival: 2, burst: 4, priority: 1 },
      { pid: "P3", arrival: 3, burst: 2, priority: 2 },
      { pid: "P4", arrival: 5, burst: 4, priority: 1 },
    ],
    rr: [
      { pid: "P1", arrival: 0, burst: 5 },
      { pid: "P2", arrival: 1, burst: 4 },
      { pid: "P3", arrival: 2, burst: 2 },
      { pid: "P4", arrival: 4, burst: 1 },
    ],
    mlq: [
      { pid: "P1", arrival: 0, burst: 6, priority: 1 },
      { pid: "P2", arrival: 1, burst: 5, priority: 2 },
      { pid: "P3", arrival: 2, burst: 4, priority: 1 },
      { pid: "P4", arrival: 3, burst: 7, priority: 3 },
    ],
    mlfq: [
      { pid: "P1", arrival: 0, burst: 9 },
      { pid: "P2", arrival: 1, burst: 5 },
      { pid: "P3", arrival: 2, burst: 3 },
      { pid: "P4", arrival: 4, burst: 7 },
    ],
  };

  if (algorithmSelect.value === "rr" || algorithmSelect.value === "mlfq") quantumInput.value = 2;
  processBody.innerHTML = "";
  processCounter = 0;
  demos[algorithmSelect.value].forEach(addProcess);
  updateDynamicFields();
  resetOutput();
}

algorithmSelect.addEventListener("change", () => {
  updateDynamicFields();
  resetOutput();
});
addProcessBtn.addEventListener("click", () => {
  addProcess();
  resetOutput();
});
demoBtn.addEventListener("click", loadDemo);
runBtn.addEventListener("click", runSelectedAlgorithm);

addProcess();
updateDynamicFields();


