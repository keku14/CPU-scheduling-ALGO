# CPU Scheduling Visualizer

This is a simple CPU scheduling visualizer made for comparing common operating system scheduling algorithms. You can enter processes, generate demo data, run an algorithm, and see the final Gantt chart with waiting time, turnaround time, response time, and completion time.

The project is built as a static website, so it can be hosted directly on GitHub Pages.

## Algorithms Included

- First Come First Serve (FCFS)
- Shortest Job First (SJF)
- Shortest Remaining Time First (SRTF)
- Priority Scheduling
- Preemptive Priority Scheduling
- Round Robin
- Multilevel Queue Scheduling
- Multilevel Feedback Queue Scheduling

## How to Use

1. Choose a scheduling algorithm from the dropdown.
2. Add the process details required for that algorithm.
3. Use `Add Process` if more rows are needed.
4. Click `Demo Processes` to quickly fill sample input.
5. Click `Run` to generate the Gantt chart and result table.

The Gantt chart section scrolls horizontally when the schedule is too long to fit on the screen.

## Running Locally

Open the project in VS Code and run this file in the terminal:

```powershell
.\run-localhost.ps1
```

You can also double-click:

```text
run-localhost.bat
```

After running it, open the localhost link printed in the terminal.


## Files

- `index.html` - page structure
- `styles.css` - styling
- `script.js` - scheduling logic and UI behavior
- `algorithms.cpp` - C++ reference implementation
- `run-localhost.ps1` - starts a local server
- `run-localhost.bat` - shortcut for running the PowerShell script
