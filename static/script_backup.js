// ========================================================
// FLOODTWIN FRONTEND
// ========================================================


// --------------------------------------------------------
// GLOBAL VARIABLES
// --------------------------------------------------------

let map;

let drainLayers = {};

let currentRainfall = 50;

let selectedForecast = 30;

let drainData = [];


// --------------------------------------------------------
// INITIALIZE MAP
// --------------------------------------------------------

function initializeMap() {

    map = L.map("map").setView(
        [22.574, 88.367],
        15
    );

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution:
                "&copy; OpenStreetMap contributors"
        }
    ).addTo(map);
}


// --------------------------------------------------------
// GET COLOR
// --------------------------------------------------------

function getColor(stress) {

    if (stress < 50) {
        return "#22c55e";
    }

    if (stress < 75) {
        return "#eab308";
    }

    if (stress < 100) {
        return "#f97316";
    }

    return "#ef4444";
}


// --------------------------------------------------------
// UPDATE MAP
// --------------------------------------------------------

function updateMap(drains) {

    // Remove old drainage lines

    Object.values(drainLayers).forEach(
        layer => map.removeLayer(layer)
    );

    drainLayers = {};


    drains.forEach(drain => {

        const stress = drain.stress;

        const color = getColor(stress);


        const line = L.polyline(
            drain.coordinates,
            {
                color: color,
                weight: 7,
                opacity: 0.9
            }
        );


        line.bindPopup(`

            <div style="
                min-width:220px;
                font-family:Arial;
            ">

                <h3 style="
                    margin-bottom:8px;
                ">
                    🚰 ${drain.name}
                </h3>

                <hr>

                <p>
                    <b>Status:</b>
                    ${drain.risk}
                </p>

                <p>
                    <b>Drain Stress:</b>
                    ${drain.stress}%
                </p>

                <p>
                    <b>Original Capacity:</b>
                    ${drain.capacity} L/min
                </p>

                <p>
                    <b>Effective Capacity:</b>
                    ${drain.effective_capacity} L/min
                </p>

                <p>
                    <b>Blockage:</b>
                    ${(drain.blockage * 100).toFixed(0)}%
                </p>

                <p>
                    <b>Estimated Flow:</b>
                    ${drain.incoming_flow} L/min
                </p>

                <p style="
                    margin-top:10px;
                    color:${color};
                    font-weight:bold;
                ">
                    ${drain.risk} RISK
                </p>

            </div>

        `);


        line.addTo(map);

        drainLayers[drain.id] = line;

    });

}


// --------------------------------------------------------
// UPDATE DASHBOARD
// --------------------------------------------------------

function updateDashboard(drains) {

    let critical = 0;

    let high = 0;

    let moderate = 0;


    drains.forEach(drain => {

        if (drain.risk === "CRITICAL") {
            critical++;
        }

        else if (drain.risk === "HIGH") {
            high++;
        }

        else if (drain.risk === "MODERATE") {
            moderate++;
        }

    });


    document.getElementById(
        "criticalCount"
    ).textContent = critical;


    document.getElementById(
        "highCount"
    ).textContent = high;


    document.getElementById(
        "moderateCount"
    ).textContent = moderate;


    document.getElementById(
        "rainfallStat"
    ).textContent = currentRainfall;

}


// --------------------------------------------------------
// LOAD DRAIN DATA
// --------------------------------------------------------

async function loadDrains() {

    try {

        const response = await fetch(
            `/api/drains?rainfall=${currentRainfall}`
        );


        const data = await response.json();


        drainData = data.drains;


        document.getElementById(
            "updatedTime"
        ).textContent = data.updated;


        updateMap(drainData);

        updateDashboard(drainData);

        updateAlerts(drainData);

        updateDrainSelector(drainData);

        loadForecast();

    }

    catch (error) {

        console.error(
            "Could not load drain data:",
            error
        );

    }

}


// --------------------------------------------------------
// ALERTS
// --------------------------------------------------------

function updateAlerts(drains) {

    const container =
        document.getElementById(
            "alertsContainer"
        );


    const dangerous =
        drains
        .filter(
            drain =>
                drain.stress >= 75
        )
        .sort(
            (a, b) =>
                b.stress - a.stress
        )
        .slice(0, 4);


    if (dangerous.length === 0) {

        container.innerHTML = `

            <div class="alert"
                 style="border-color:#22c55e">

                <div class="alert-title">
                    🟢 No Critical Alerts
                </div>

                <div class="alert-text">
                    Current drainage network is
                    operating within acceptable limits.
                </div>

            </div>

        `;

        return;
    }


    container.innerHTML = "";


    dangerous.forEach(drain => {

        const color =
            getColor(drain.stress);


        let prediction =
            "monitor closely";


        if (drain.stress >= 100) {

            prediction =
                "overflow may already be occurring";

        }

        else if (drain.stress >= 90) {

            prediction =
                "overflow possible soon";

        }

        else if (drain.stress >= 75) {

            prediction =
                "approaching capacity";

        }


        container.innerHTML += `

            <div class="alert"
                 style="border-color:${color}">

                <div class="alert-title">

                    ${drain.risk === "CRITICAL"
                        ? "🔴"
                        : "🟠"
                    }

                    ${drain.name}

                </div>

                <div class="alert-text">

                    Drain stress:
                    <b>${drain.stress}%</b>

                    —
                    ${prediction}

                </div>

            </div>

        `;

    });

}


// --------------------------------------------------------
// FORECAST
// --------------------------------------------------------

async function loadForecast() {

    try {

        const response = await fetch(
            `/api/forecast?rainfall=${currentRainfall}`
        );


        const data = await response.json();


        const container =
            document.getElementById(
                "forecastContainer"
            );


        container.innerHTML = "";


        data.forEach(item => {

            const stress =
                Math.min(
                    item.max_stress,
                    150
                );


            const width =
                Math.min(
                    stress / 1.5,
                    100
                );


            const color =
                getColor(item.max_stress);


            container.innerHTML += `

                <div class="forecast-item">

                    <div class="forecast-top">

                        <span>
                            +${item.minutes} minutes
                        </span>

                        <strong>
                            ${item.max_stress}%
                        </strong>

                    </div>

                    <div class="progress">

                        <div
                            class="progress-bar"
                            style="
                                width:${width}%;
                                background:${color};
                            "
                        ></div>

                    </div>

                    <div style="
                        font-size:10px;
                        color:#8994a5;
                        margin-top:4px;
                    ">

                        Forecast rainfall:
                        ${item.rainfall} mm/hr

                    </div>

                </div>

            `;

        });

    }

    catch (error) {

        console.error(
            "Forecast error:",
            error
        );

    }

}


// --------------------------------------------------------
// DRAIN SELECTOR
// --------------------------------------------------------

function updateDrainSelector(drains) {

    const select =
        document.getElementById(
            "drainSelect"
        );


    const current =
        select.value;


    select.innerHTML = "";


    drains.forEach(drain => {

        const option =
            document.createElement(
                "option"
            );


        option.value =
            drain.id;


        option.textContent =
            `${drain.id} — ${drain.name}`;


        select.appendChild(option);

    });


    if (current) {

        select.value = current;

    }

}


// --------------------------------------------------------
// WHAT-IF SIMULATION
// --------------------------------------------------------

async function runWhatIf() {

    const drainId =
        document.getElementById(
            "drainSelect"
        ).value;


    const resultContainer =
        document.getElementById(
            "whatifResult"
        );


    resultContainer.innerHTML = `

        <div class="placeholder">
            Simulating...
        </div>

    `;


    try {

        const response =
            await fetch(
                "/api/whatif",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({

                        drain_id:
                            drainId,

                        rainfall:
                            currentRainfall

                    })

                }
            );


        const data =
            await response.json();


        const beforeColor =
            getColor(data.before);


        const afterColor =
            getColor(data.after);


        resultContainer.innerHTML = `

            <div style="
                text-align:center;
                width:100%;
            ">

                <div style="
                    font-size:11px;
                    color:#7c889a;
                    margin-bottom:7px;
                ">

                    ${data.drain}

                </div>


                <div>

                    <span
                        class="whatif-number"
                        style="color:${beforeColor}"
                    >

                        ${data.before}%

                    </span>


                    <span class="arrow">
                        →
                    </span>


                    <span
                        class="whatif-number"
                        style="color:${afterColor}"
                    >

                        ${data.after}%

                    </span>

                </div>


                <div style="
                    font-size:11px;
                    color:#6d7889;
                    margin-top:4px;
                ">

                    ${data.before_risk}

                    →

                    ${data.after_risk}

                </div>


                <div class="improvement">

                    ✓ Estimated stress reduction:

                    ${data.improvement}
                    percentage points

                </div>

            </div>

        `;

    }

    catch (error) {

        console.error(
            "What-if error:",
            error
        );


        resultContainer.innerHTML = `

            <div class="placeholder">

                Simulation failed.

            </div>

        `;

    }

}


// --------------------------------------------------------
// RAINFALL SLIDER
// --------------------------------------------------------

document
    .getElementById("rainSlider")
    .addEventListener(
        "input",
        function () {

            currentRainfall =
                Number(this.value);


            document.getElementById(
                "rainValue"
            ).textContent =
                currentRainfall;


            document.getElementById(
                "rainfallStat"
            ).textContent =
                currentRainfall;


            loadDrains();

        }
    );


// --------------------------------------------------------
// FORECAST BUTTONS
// --------------------------------------------------------

document
    .querySelectorAll(".forecast-btn")
    .forEach(button => {

        button.addEventListener(
            "click",
            function () {

                document
                    .querySelectorAll(
                        ".forecast-btn"
                    )
                    .forEach(
                        btn =>
                            btn.classList
                                .remove("active")
                    );


                this.classList.add(
                    "active"
                );


                selectedForecast =
                    Number(
                        this.dataset.time
                    );

            }
        );

    });


// --------------------------------------------------------
// WHAT-IF BUTTON
// --------------------------------------------------------

document
    .getElementById(
        "simulateButton"
    )
    .addEventListener(
        "click",
        runWhatIf
    );


// --------------------------------------------------------
// START FLOODTWIN
// --------------------------------------------------------

initializeMap();

loadDrains();


// Refresh the dashboard every 20 seconds

setInterval(
    loadDrains,
    20000
);