#include <algorithm>
#include <iostream>
#include <limits>
#include <queue>
#include <string>
#include <vector>

using namespace std;

struct Process {
    string id;
    int arrival;
    int burst;
    int priority = 0;
    int order;
    int remaining;
    int completion = 0;
    int firstStart = -1;
};

struct Segment {
    string id;
    int start;
    int end;
};

void pushSegment(vector<Segment>& timeline, const string& id, int start, int end) {
    if (end <= start) return;
    if (!timeline.empty() && timeline.back().id == id && timeline.back().end == start) {
        timeline.back().end = end;
        return;
    }
    timeline.push_back({id, start, end});
}

void printResult(vector<Process> processes, const vector<Segment>& timeline) {
    sort(processes.begin(), processes.end(), [](const Process& a, const Process& b) {
        return a.order < b.order;
    });

    cout << "\nGantt Chart:\n";
    for (const auto& segment : timeline) {
        cout << "[" << segment.start << " " << segment.id << " " << segment.end << "] ";
    }

    double totalWaiting = 0, totalTurnaround = 0, totalResponse = 0;
    cout << "\n\nPID\tCT\tTAT\tWT\tRT\n";
    for (const auto& process : processes) {
        int turnaround = process.completion - process.arrival;
        int waiting = turnaround - process.burst;
        int response = process.firstStart - process.arrival;
        totalWaiting += waiting;
        totalTurnaround += turnaround;
        totalResponse += response;
        cout << process.id << "\t" << process.completion << "\t" << turnaround << "\t" << waiting << "\t" << response << "\n";
    }

    cout << "\nAverage waiting time: " << totalWaiting / processes.size();
    cout << "\nAverage turnaround time: " << totalTurnaround / processes.size();
    cout << "\nAverage response time: " << totalResponse / processes.size() << "\n";
}

vector<Process> readProcesses(bool needPriority) {
    int n;
    cout << "Number of processes: ";
    cin >> n;

    vector<Process> processes(n);
    for (int i = 0; i < n; i++) {
        processes[i].id = "P" + to_string(i + 1);
        processes[i].order = i;
        cout << "Arrival and burst for " << processes[i].id << ": ";
        cin >> processes[i].arrival >> processes[i].burst;
        if (needPriority) {
            cout << "Priority for " << processes[i].id << ": ";
            cin >> processes[i].priority;
        }
        processes[i].remaining = processes[i].burst;
    }
    return processes;
}

vector<Segment> fcfs(vector<Process>& processes) {
    sort(processes.begin(), processes.end(), [](const Process& a, const Process& b) {
        return a.arrival == b.arrival ? a.order < b.order : a.arrival < b.arrival;
    });

    vector<Segment> timeline;
    int time = processes.empty() ? 0 : processes.front().arrival;
    for (auto& process : processes) {
        if (time < process.arrival) {
            pushSegment(timeline, "Idle", time, process.arrival);
            time = process.arrival;
        }
        process.firstStart = time;
        pushSegment(timeline, process.id, time, time + process.burst);
        time += process.burst;
        process.completion = time;
    }
    return timeline;
}

bool priorityBetter(const Process& a, const Process& b, bool lowerPriorityWins) {
    if (a.priority == b.priority) return a.arrival < b.arrival || (a.arrival == b.arrival && a.order < b.order);
    return lowerPriorityWins ? a.priority < b.priority : a.priority > b.priority;
}

vector<Segment> nonPreemptive(vector<Process>& processes, int mode, bool lowerPriorityWins) {
    vector<Segment> timeline;
    vector<bool> done(processes.size(), false);
    int completed = 0;
    int time = min_element(processes.begin(), processes.end(), [](const Process& a, const Process& b) {
        return a.arrival < b.arrival;
    })->arrival;

    while (completed < (int)processes.size()) {
        int best = -1;
        for (int i = 0; i < (int)processes.size(); i++) {
            if (done[i] || processes[i].arrival > time) continue;
            bool better = false;
            if (best == -1) {
                better = true;
            } else if (mode == 1) {
                better = processes[i].burst < processes[best].burst ||
                    (processes[i].burst == processes[best].burst && processes[i].arrival < processes[best].arrival);
            } else {
                better = priorityBetter(processes[i], processes[best], lowerPriorityWins);
            }
            if (better) best = i;
        }

        if (best == -1) {
            int nextArrival = numeric_limits<int>::max();
            for (int i = 0; i < (int)processes.size(); i++) {
                if (!done[i]) nextArrival = min(nextArrival, processes[i].arrival);
            }
            pushSegment(timeline, "Idle", time, nextArrival);
            time = nextArrival;
            continue;
        }

        processes[best].firstStart = time;
        pushSegment(timeline, processes[best].id, time, time + processes[best].burst);
        time += processes[best].burst;
        processes[best].completion = time;
        done[best] = true;
        completed++;
    }
    return timeline;
}

vector<Segment> sjf(vector<Process>& processes) {
    return nonPreemptive(processes, 1, true);
}

vector<Segment> priorityNonPreemptive(vector<Process>& processes, bool lowerPriorityWins) {
    return nonPreemptive(processes, 2, lowerPriorityWins);
}

vector<Segment> preemptive(vector<Process>& processes, int mode, bool lowerPriorityWins) {
    vector<Segment> timeline;
    int completed = 0;
    int time = min_element(processes.begin(), processes.end(), [](const Process& a, const Process& b) {
        return a.arrival < b.arrival;
    })->arrival;

    while (completed < (int)processes.size()) {
        int best = -1;
        for (int i = 0; i < (int)processes.size(); i++) {
            if (processes[i].arrival > time || processes[i].remaining == 0) continue;
            bool better = false;
            if (best == -1) {
                better = true;
            } else if (mode == 1) {
                better = processes[i].remaining < processes[best].remaining ||
                    (processes[i].remaining == processes[best].remaining && processes[i].arrival < processes[best].arrival);
            } else {
                better = priorityBetter(processes[i], processes[best], lowerPriorityWins);
            }
            if (better) best = i;
        }

        if (best == -1) {
            int nextArrival = numeric_limits<int>::max();
            for (const auto& process : processes) {
                if (process.remaining > 0) nextArrival = min(nextArrival, process.arrival);
            }
            pushSegment(timeline, "Idle", time, nextArrival);
            time = nextArrival;
            continue;
        }

        if (processes[best].firstStart == -1) processes[best].firstStart = time;
        pushSegment(timeline, processes[best].id, time, time + 1);
        processes[best].remaining--;
        time++;
        if (processes[best].remaining == 0) {
            processes[best].completion = time;
            completed++;
        }
    }
    return timeline;
}

vector<Segment> srtf(vector<Process>& processes) {
    return preemptive(processes, 1, true);
}

vector<Segment> priorityPreemptive(vector<Process>& processes, bool lowerPriorityWins) {
    return preemptive(processes, 2, lowerPriorityWins);
}

vector<Segment> roundRobin(vector<Process>& processes, int quantum) {
    sort(processes.begin(), processes.end(), [](const Process& a, const Process& b) {
        return a.arrival == b.arrival ? a.order < b.order : a.arrival < b.arrival;
    });

    vector<Segment> timeline;
    queue<int> ready;
    int time = processes.front().arrival;
    int index = 0;
    int completed = 0;

    auto enqueueArrivals = [&]() {
        while (index < (int)processes.size() && processes[index].arrival <= time) {
            ready.push(index++);
        }
    };

    enqueueArrivals();
    while (completed < (int)processes.size()) {
        if (ready.empty()) {
            pushSegment(timeline, "Idle", time, processes[index].arrival);
            time = processes[index].arrival;
            enqueueArrivals();
            continue;
        }

        int current = ready.front();
        ready.pop();
        if (processes[current].firstStart == -1) processes[current].firstStart = time;
        int slice = min(quantum, processes[current].remaining);
        pushSegment(timeline, processes[current].id, time, time + slice);
        processes[current].remaining -= slice;
        time += slice;
        enqueueArrivals();

        if (processes[current].remaining > 0) {
            ready.push(current);
        } else {
            processes[current].completion = time;
            completed++;
        }
    }
    return timeline;
}


vector<Segment> multilevelQueue(vector<Process>& processes) {
    sort(processes.begin(), processes.end(), [](const Process& a, const Process& b) {
        return a.arrival == b.arrival ? a.order < b.order : a.arrival < b.arrival;
    });

    vector<Segment> timeline;
    vector<queue<int>> queues(4);
    int time = processes.front().arrival;
    int index = 0;
    int completed = 0;

    auto enqueueArrivals = [&]() {
        while (index < (int)processes.size() && processes[index].arrival <= time) {
            int level = max(1, min(3, processes[index].priority));
            queues[level].push(index++);
        }
    };

    enqueueArrivals();
    while (completed < (int)processes.size()) {
        int level = -1;
        for (int i = 1; i <= 3; i++) {
            if (!queues[i].empty()) {
                level = i;
                break;
            }
        }

        if (level == -1) {
            pushSegment(timeline, "Idle", time, processes[index].arrival);
            time = processes[index].arrival;
            enqueueArrivals();
            continue;
        }

        int current = queues[level].front();
        queues[level].pop();
        if (processes[current].firstStart == -1) processes[current].firstStart = time;
        int quantum = level == 1 ? 2 : (level == 2 ? 4 : processes[current].remaining);
        int slice = min(quantum, processes[current].remaining);
        pushSegment(timeline, processes[current].id + " Q" + to_string(level), time, time + slice);
        processes[current].remaining -= slice;
        time += slice;
        enqueueArrivals();

        if (processes[current].remaining > 0) {
            queues[level].push(current);
        } else {
            processes[current].completion = time;
            completed++;
        }
    }
    return timeline;
}

vector<Segment> multilevelFeedbackQueue(vector<Process>& processes, int baseQuantum) {
    sort(processes.begin(), processes.end(), [](const Process& a, const Process& b) {
        return a.arrival == b.arrival ? a.order < b.order : a.arrival < b.arrival;
    });

    vector<Segment> timeline;
    vector<queue<int>> queues(3);
    vector<int> quantums = {baseQuantum, baseQuantum * 2, numeric_limits<int>::max()};
    int time = processes.front().arrival;
    int index = 0;
    int completed = 0;

    auto enqueueArrivals = [&]() {
        while (index < (int)processes.size() && processes[index].arrival <= time) {
            queues[0].push(index++);
        }
    };

    enqueueArrivals();
    while (completed < (int)processes.size()) {
        int level = -1;
        for (int i = 0; i < 3; i++) {
            if (!queues[i].empty()) {
                level = i;
                break;
            }
        }

        if (level == -1) {
            pushSegment(timeline, "Idle", time, processes[index].arrival);
            time = processes[index].arrival;
            enqueueArrivals();
            continue;
        }

        int current = queues[level].front();
        queues[level].pop();
        if (processes[current].firstStart == -1) processes[current].firstStart = time;
        int slice = min(quantums[level], processes[current].remaining);
        pushSegment(timeline, processes[current].id + " Q" + to_string(level + 1), time, time + slice);
        processes[current].remaining -= slice;
        time += slice;
        enqueueArrivals();

        if (processes[current].remaining > 0) {
            queues[min(level + 1, 2)].push(current);
        } else {
            processes[current].completion = time;
            completed++;
        }
    }
    return timeline;
}
int main() {
    cout << "1.FCFS  2.SJF  3.SRTF  4.Priority  5.Priority Preemptive  6.Round Robin  7.Multilevel Queue  8.Multilevel Feedback Queue\nChoose algorithm: ";
    int choice;
    cin >> choice;

    bool needPriority = choice == 4 || choice == 5 || choice == 7;
    vector<Process> processes = readProcesses(needPriority);
    vector<Segment> timeline;

    if (choice == 1) {
        timeline = fcfs(processes);
    } else if (choice == 2) {
        timeline = sjf(processes);
    } else if (choice == 3) {
        timeline = srtf(processes);
    } else if (choice == 4 || choice == 5) {
        int rule;
        cout << "Priority rule (1 = lower number wins, 2 = higher number wins): ";
        cin >> rule;
        bool lowerPriorityWins = rule != 2;
        timeline = choice == 4
            ? priorityNonPreemptive(processes, lowerPriorityWins)
            : priorityPreemptive(processes, lowerPriorityWins);
    } else if (choice == 6) {
        int quantum;
        cout << "Time quantum: ";
        cin >> quantum;
        timeline = roundRobin(processes, quantum);
    } else if (choice == 7) {
        timeline = multilevelQueue(processes);
    } else if (choice == 8) {
        int quantum;
        cout << "Base time quantum: ";
        cin >> quantum;
        timeline = multilevelFeedbackQueue(processes, quantum);
    } else {
        cout << "Invalid choice.\n";
        return 1;
    }

    printResult(processes, timeline);
    return 0;
}

