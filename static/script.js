// ============================================================
// FLOODTWIN — COMPLETE COMMAND CENTER JAVASCRIPT
// ============================================================

let map;
let drainLayers = {};
let nodeLayers = {};
let flowAnimations = [];
let heatLayer = null;
let routeLayer = null;

let drainData = [];
let currentRainfall = 50;
let selectedForecast = 30;


// ============================================================
// CLOCK
// ============================================================

function updateClock() {

    const now = new Date();

    const time =
        now.toLocaleTimeString(
            "en-IN",
            {
                hour12: false
            }
        );

    const clock =
        document.getElementById(
            "liveClock"
        );

    if (clock) {
        clock.textContent = time;
    }
}

setInterval(
    updateClock,
    1000
);

updateClock();


// ============================================================
// MAP
// ============================================================

function initializeMap() {

    map = L.map("map", {
        zoomControl: true
    }).setView(
        [22.553, 88.357],
        13
    );


    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution:
                "&copy; OpenStreetMap contributors"
        }
    ).addTo(map);


    // Small map label
    L.control.scale({
        imperial: false
    }).addTo(map);
}


// ============================================================
// RISK COLOR
// ============================================================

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


// ============================================================
// RISK TEXT
// ============================================================

function getRiskEmoji(risk) {

    if (risk === "CRITICAL") {
        return "🔴";
    }

    if (risk === "HIGH") {
        return "🟠";
    }

    if (risk === "MODERATE") {
        return "🟡";
    }

    return "🟢";
}


// ============================================================
// CLEAR FLOW ANIMATIONS
// ============================================================

function clearFlowAnimations() {

    flowAnimations.forEach(
        item => {

            if (
                item.marker &&
                map.hasLayer(
                    item.marker
                )
            ) {
                map.removeLayer(
                    item.marker
                );
            }

        }
    );

    flowAnimations = [];
}


// ============================================================
// WATER FLOW
// ============================================================

function createWaterFlow(
    coordinates
) {

    if (
        !coordinates ||
        coordinates.length < 2
    ) {
        return;
    }


    const start =
        coordinates[0];

    const end =
        coordinates[
            coordinates.length - 1
        ];


    const marker =
        L.circleMarker(
            start,
            {
                radius: 4,
                color: "#ffffff",
                weight: 1,
                fillColor: "#38bdf8",
                fillOpacity: 1
            }
        ).addTo(map);


    const animation = {

        marker: marker,

        progress:
            Math.random(),

        speed:
            0.002 + Math.random() * 0.002

    };


    flowAnimations.push(
        animation
    );


    function animate() {

        if (
            !map.hasLayer(marker)
        ) {
            return;
        }


        animation.progress +=
            animation.speed;


        if (
            animation.progress >= 1
        ) {
            animation.progress = 0;
        }


        const lat =
            start[0] +
            (
                end[0] -
                start[0]
            ) *
            animation.progress;


        const lng =
            start[1] +
            (
                end[1] -
                start[1]
            ) *
            animation.progress;


        marker.setLatLng(
            [lat, lng]
        );


        requestAnimationFrame(
            animate
        );
    }


    animate();
}


// ============================================================
// REMOVE MAP LAYERS
// ============================================================

function clearDrainMap() {

    Object.values(
        drainLayers
    ).forEach(
        layer => {

            if (
                map.hasLayer(layer)
            ) {
                map.removeLayer(
                    layer
                );
            }

        }
    );


    Object.values(
        nodeLayers
    ).forEach(
        layer => {

            if (
                map.hasLayer(layer)
            ) {
                map.removeLayer(
                    layer
                );
            }

        }
    );


    drainLayers = {};
    nodeLayers = {};

    clearFlowAnimations();
}


// ============================================================
// DRAIN POPUP
// ============================================================

function createDrainPopup(
    drain
) {

    const color =
        getColor(
            drain.stress
        );


    const floodDepth =
        drain.flood_depth || 0;


    const timeText =
        drain.time_to_flood
            ? `${drain.time_to_flood} min`
            : "No immediate threat";


    return `

        <div style="
            min-width:245px;
            font-family:Arial,sans-serif;
        ">

            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                margin-bottom:8px;
            ">

                <strong style="
                    font-size:15px;
                ">
                    🚰 ${drain.name}
                </strong>

                <span style="
                    color:${color};
                    font-weight:800;
                    font-size:10px;
                ">
                    ${drain.risk}
                </span>

            </div>

            <hr style="
                border:none;
                border-top:1px solid #30445a;
                margin:7px 0;
            ">

            <p>
                <b>Drain ID:</b>
                ${drain.id}
            </p>

            <p>
                <b>Stress:</b>
                ${drain.stress}%
            </p>

            <p>
                <b>Capacity:</b>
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

            <p>
                <b>Flood Depth:</b>
                ${floodDepth} m
            </p>

            <p>
                <b>Time to Impact:</b>
                ${timeText}
            </p>

            <div style="
                margin-top:10px;
                padding:8px;
                background:${color}22;
                border:1px solid ${color}55;
                border-radius:7px;
                color:${color};
                text-align:center;
                font-weight:800;
            ">

                ${getRiskEmoji(drain.risk)}
                ${drain.risk} RISK

            </div>

            <div style="
                margin-top:7px;
                color:#64748b;
                font-size:8px;
            ">

                SIMULATED DIGITAL-TWIN DATA

            </div>

        </div>
    `;
}


// ============================================================
// DRAW DRAIN NETWORK
// ============================================================

function drawDrainNetwork(
    drains
) {

    drains.forEach(
        drain => {

            const color =
                getColor(
                    drain.stress
                );


            const line =
                L.polyline(
                    drain.coordinates,
                    {
                        color: color,
                        weight:
                            drain.stress >= 100
                                ? 9
                                : 7,
                        opacity: 0.9
                    }
                );


            line.bindPopup(
                createDrainPopup(
                    drain
                )
            );


            line.bindTooltip(
                `${drain.id} • ${drain.stress}% stress`,
                {
                    sticky: true
                }
            );


            line.addTo(map);


            drainLayers[
                drain.id
            ] = line;


            // Animated water
            createWaterFlow(
                drain.coordinates
            );


            // Node
            const node =
                L.circleMarker(
                    drain.coordinates[0],
                    {
                        radius: 8,
                        color: "#ffffff",
                        weight: 2,
                        fillColor: color,
                        fillOpacity: 1
                    }
                ).addTo(map);


            node.bindPopup(
                createDrainPopup(
                    drain
                )
            );


            nodeLayers[
                drain.id
            ] = node;


            // Critical pulse
            if (
                drain.stress >= 100
            ) {

                const pulse =
                    L.circleMarker(
                        drain.coordinates[0],
                        {
                            radius: 15,
                            color: color,
                            weight: 2,
                            fillOpacity: 0
                        }
                    ).addTo(map);


                let radius = 15;
                let growing = true;


                const pulseTimer =
                    setInterval(
                        () => {

                            if (
                                !map.hasLayer(
                                    pulse
                                )
                            ) {

                                clearInterval(
                                    pulseTimer
                                );

                                return;
                            }


                            if (growing) {

                                radius += 0.35;

                                if (
                                    radius >= 24
                                ) {
                                    growing = false;
                                }

                            } else {

                                radius -= 0.35;

                                if (
                                    radius <= 15
                                ) {
                                    growing = true;
                                }

                            }


                            pulse.setRadius(
                                radius
                            );

                        },
                        50
                    );

            }

        }
    );
}


// ============================================================
// HEATMAP
// ============================================================

async function updateHeatmap() {

    try {

        const response =
            await fetch(
                `/api/hotspots?rainfall=${currentRainfall}`
            );


        const data =
            await response.json();


        if (heatLayer) {

            map.removeLayer(
                heatLayer
            );

            heatLayer = null;
        }


        const points =
            data.hotspots.map(
                hotspot => [

                    hotspot.lat,

                    hotspot.lng,

                    Math.max(
                        0.15,
                        hotspot.intensity
                    )

                ]
            );


        if (
            points.length === 0
        ) {
            return;
        }


        heatLayer =
            L.heatLayer(
                points,
                {
                    radius: 45,
                    blur: 28,
                    maxZoom: 16,
                    max: 1
                }
            );


        if (
            document.getElementById(
                "heatToggle"
            ).checked
        ) {

            heatLayer.addTo(map);

        }

    }

    catch (error) {

        console.error(
            "Heatmap error:",
            error
        );

    }
}


// ============================================================
// MAP UPDATE
// ============================================================

async function updateMap(
    drains
) {

    clearDrainMap();


    if (
        document.getElementById(
            "drainToggle"
        ).checked
    ) {

        drawDrainNetwork(
            drains
        );

    }


    await updateHeatmap();

    updateRouteLayer();

}


// ============================================================
// DASHBOARD
// ============================================================

function updateDashboard(
    drains
) {

    let critical = 0;
    let high = 0;
    let moderate = 0;
    let flooded = 0;


    drains.forEach(
        drain => {

            if (
                drain.risk ===
                "CRITICAL"
            ) {
                critical++;
            }

            else if (
                drain.risk ===
                "HIGH"
            ) {
                high++;
            }

            else if (
                drain.risk ===
                "MODERATE"
            ) {
                moderate++;
            }


            if (
                drain.flood_depth > 0
            ) {
                flooded++;
            }

        }
    );


    setText(
        "criticalCount",
        critical
    );


    setText(
        "highCount",
        high
    );


    setText(
        "moderateCount",
        moderate
    );


    setText(
        "floodZoneCount",
        flooded
    );


    setText(
        "rainfallStat",
        currentRainfall
    );

}


// ============================================================
// SAFE TEXT HELPER
// ============================================================

function setText(
    id,
    value
) {

    const element =
        document.getElementById(id);


    if (element) {
        element.textContent =
            value;
    }
}


// ============================================================
// LOAD DRAINS
// ============================================================

async function loadDrains() {

    try {

        const response =
            await fetch(
                `/api/drains?rainfall=${currentRainfall}`
            );


        const data =
            await response.json();


        drainData =
            data.drains;


        setText(
            "updatedTime",
            data.updated
        );


        updateDashboard(
            drainData
        );


        await updateMap(
            drainData
        );


        updateAlerts(
            drainData
        );


        updateDrainSelector(
            drainData
        );


        await loadForecast();

        await loadWeather();

        await loadSensors();

    }

    catch (error) {

        console.error(
            "FloodTwin data error:",
            error
        );

    }

}


// ============================================================
// ALERT SYSTEM
// ============================================================

function updateAlerts(
    drains
) {

    const container =
        document.getElementById(
            "alertsContainer"
        );


    if (!container) {
        return;
    }


    const dangerous =
        drains
        .filter(
            drain =>
                drain.stress >= 75
        )
        .sort(
            (a, b) =>
                b.stress -
                a.stress
        )
        .slice(0, 5);


    if (
        dangerous.length === 0
    ) {

        container.innerHTML = `

            <div
                class="alert"
                style="border-color:#22c55e"
            >

                <div class="alert-title">
                    🟢 Network Stable
                </div>

                <div class="alert-text">

                    No high-risk drainage
                    conditions detected.

                </div>

            </div>

        `;

        return;
    }


    container.innerHTML = "";


    dangerous.forEach(
        drain => {

            const color =
                getColor(
                    drain.stress
                );


            let message;


            if (
                drain.stress >= 100
            ) {

                message =
                    "Overflow risk detected.";

            }

            else if (
                drain.stress >= 90
            ) {

                message =
                    "Approaching drainage capacity.";

            }

            else {

                message =
                    "High drainage stress.";

            }


            const time =
                drain.time_to_flood
                    ? ` Impact estimate: ${drain.time_to_flood} min.`
                    : "";


            container.innerHTML += `

                <div
                    class="alert"
                    style="
                        border-color:${color};
                    "
                >

                    <div class="alert-title">

                        ${getRiskEmoji(
                            drain.risk
                        )}

                        ${drain.name}

                    </div>

                    <div class="alert-text">

                        <b>
                            ${drain.stress}%
                        </b>
                        stress.

                        ${message}

                        ${time}

                    </div>

                </div>

            `;

        }
    );

}


// ============================================================
// FORECAST
// ============================================================

async function loadForecast() {

    try {

        const response =
            await fetch(
                `/api/forecast?rainfall=${currentRainfall}`
            );


        const data =
            await response.json();


        const container =
            document.getElementById(
                "forecastContainer"
            );


        if (!container) {
            return;
        }


        container.innerHTML = "";


        data.forEach(
            item => {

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
                    getColor(
                        item.max_stress
                    );


                container.innerHTML += `

                    <div class="forecast-item">

                        <div class="forecast-top">

                            <span>
                                +${item.minutes} minutes
                            </span>

                            <strong
                                style="color:${color}"
                            >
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
                            font-size:9px;
                            color:#64748b;
                            margin-top:4px;
                        ">

                            Forecast rainfall:
                            ${item.rainfall} mm/hr

                        </div>

                    </div>

                `;

            }
        );

    }

    catch (error) {

        console.error(
            "Forecast error:",
            error
        );

    }

}


// ============================================================
// DRAIN SELECTOR
// ============================================================

function updateDrainSelector(
    drains
) {

    const select =
        document.getElementById(
            "drainSelect"
        );


    if (!select) {
        return;
    }


    const previous =
        select.value;


    select.innerHTML = "";


    drains.forEach(
        drain => {

            const option =
                document.createElement(
                    "option"
                );


            option.value =
                drain.id;


            option.textContent =
                `${drain.id} — ${drain.name}`;


            select.appendChild(
                option
            );

        }
    );


    if (
        previous &&
        drains.some(
            d => d.id === previous
        )
    ) {

        select.value =
            previous;

    }

}


// ============================================================
// WHAT-IF SIMULATOR
// ============================================================

async function runWhatIf() {

    const drainSelect =
        document.getElementById(
            "drainSelect"
        );


    const actionSelect =
        document.getElementById(
            "actionSelect"
        );


    const resultContainer =
        document.getElementById(
            "whatifResult"
        );


    if (
        !drainSelect ||
        !resultContainer
    ) {
        return;
    }


    const drainId =
        drainSelect.value;


    const action =
        actionSelect
            ? actionSelect.value
            : "clear";


    resultContainer.innerHTML = `

        <div class="placeholder">

            Running digital-twin simulation...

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


        if (data.error) {
            throw new Error(
                data.error
            );
        }


        let multiplier = 1;


        if (
            action === "pump"
        ) {
            multiplier = 0.78;
        }

        else if (
            action === "barrier"
        ) {
            multiplier = 0.88;
        }


        const after =
            Math.max(
                0,
                Number(
                    data.after
                ) *
                multiplier
            );


        const before =
            Number(
                data.before
            );


        const improvement =
            Math.max(
                0,
                before - after
            );


        const beforeColor =
            getColor(
                before
            );


        const afterColor =
            getColor(
                after
            );


        const afterRisk =
            after >= 100
                ? "CRITICAL"
                : after >= 75
                    ? "HIGH"
                    : after >= 50
                        ? "MODERATE"
                        : "LOW";


        resultContainer.innerHTML = `

            <div style="
                width:100%;
                text-align:center;
            ">

                <div style="
                    color:#72839a;
                    font-size:9px;
                    margin-bottom:7px;
                ">

                    ${data.drain}

                </div>


                <div>

                    <span
                        class="whatif-number"
                        style="color:${beforeColor}"
                    >
                        ${before.toFixed(1)}%
                    </span>


                    <span class="arrow">
                        →
                    </span>


                    <span
                        class="whatif-number"
                        style="color:${afterColor}"
                    >
                        ${after.toFixed(1)}%
                    </span>

                </div>


                <div style="
                    color:#718198;
                    font-size:9px;
                    margin-top:3px;
                ">

                    ${data.before_risk}
                    →
                    ${afterRisk}

                </div>


                <div class="improvement">

                    ✓ ${actionLabel(action)}

                    reduces estimated stress by

                    <b>
                        ${improvement.toFixed(1)}
                    </b>

                    points

                </div>


                <div style="
                    color:#52657b;
                    font-size:8px;
                    margin-top:8px;
                ">

                    Decision-support simulation only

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


function actionLabel(
    action
) {

    if (
        action === "pump"
    ) {
        return "Emergency pump";
    }

    if (
        action === "barrier"
    ) {
        return "Flood barrier";
    }

    return "Blockage clearing";
}


// ============================================================
// WEATHER
// ============================================================

async function loadWeather() {

    try {

        const response =
            await fetch(
                `/api/weather?rainfall=${currentRainfall}`
            );


        const data =
            await response.json();


        setText(
            "weatherRain",
            data.rainfall
        );


        setText(
            "weatherTemp",
            data.temperature
        );


        setText(
            "weatherHumidity",
            data.humidity
        );


        setText(
            "weatherWind",
            data.wind
        );


        setText(
            "weatherCondition",
            `${data.condition} • ${data.source}`
        );

    }

    catch (error) {

        console.error(
            "Weather error:",
            error
        );

    }

}


// ============================================================
// IOT SENSORS
// ============================================================

async function loadSensors() {

    try {

        const response =
            await fetch(
                "/api/sensors"
            );


        const data =
            await response.json();


        const container =
            document.getElementById(
                "sensorContainer"
            );


        if (!container) {
            return;
        }


        container.innerHTML = "";


        let online = 0;


        data.sensors.forEach(
            sensor => {

                if (
                    sensor.status ===
                    "ONLINE"
                ) {
                    online++;
                }


                const statusClass =
                    sensor.status
                        .toLowerCase();


                container.innerHTML += `

                    <div class="sensor">

                        <div class="sensor-top">

                            <span class="sensor-id">

                                ${sensor.id}

                            </span>

                            <span
                                class="
                                    sensor-status
                                    ${statusClass}
                                "
                            >

                                ${sensor.status}

                            </span>

                        </div>


                        <div class="sensor-location">

                            ${sensor.location}

                        </div>


                        <div class="sensor-meta">

                            <span>
                                💧 ${sensor.water_level}m
                            </span>

                            <span>
                                🔋 ${sensor.battery}%
                            </span>

                            <span>
                                ${sensor.last_update}
                            </span>

                        </div>

                    </div>

                `;

            }
        );


        setText(
            "sensorOnline",
            `${online} ONLINE`
        );

    }

    catch (error) {

        console.error(
            "Sensor error:",
            error
        );

    }

}


// ============================================================
// SAFE ROUTE
// ============================================================

async function analyzeRoute() {

    const routeResult =
        document.getElementById(
            "routeResult"
        );


    try {

        const response =
            await fetch(
                `/api/routes?rainfall=${currentRainfall}`
            );


        const data =
            await response.json();


        let icon = "🟢";


        if (
            data.risk === "HIGH"
        ) {
            icon = "🔴";
        }

        else if (
            data.risk === "MODERATE"
        ) {
            icon = "🟡";
        }


        routeResult.innerHTML = `

            <div class="route-icon">

                ${icon}

            </div>

            <div>

                <strong>

                    ${data.status}

                </strong>

                <p>

                    ${data.message}

                </p>

            </div>

        `;


        drawSafeRoute(
            data.risk
        );

    }

    catch (error) {

        console.error(
            "Route error:",
            error
        );

    }

}


// ============================================================
// DRAW SAFE ROUTE
// ============================================================

function drawSafeRoute(
    risk
) {

    if (routeLayer) {

        map.removeLayer(
            routeLayer
        );

        routeLayer = null;
    }


    if (
        !document.getElementById(
            "routeToggle"
        ).checked
    ) {
        return;
    }


    const routeColor =
        risk === "HIGH"
            ? "#f97316"
            : "#22c55e";


    routeLayer =
        L.polyline(
            [
                [22.555, 88.345],
                [22.565, 88.350],
                [22.574, 88.358],
                [22.582, 88.365],
                [22.590, 88.372]
            ],
            {
                color: routeColor,
                weight: 6,
                opacity: 0.9,
                dashArray: "12 8"
            }
        ).addTo(map);


    routeLayer.bindTooltip(
        "Recommended emergency corridor",
        {
            sticky: true
        }
    );


    routeLayer.bindPopup(`

        <strong>
            🛣️ Recommended Route
        </strong>

        <br><br>

        This is a simulated
        flood-aware emergency corridor.

        <br><br>

        <small>
            DEMO / SIMULATION
        </small>

    `);

}


// ============================================================
// ROUTE LAYER TOGGLE
// ============================================================

function updateRouteLayer() {

    if (
        document.getElementById(
            "routeToggle"
        ).checked
    ) {

        analyzeRoute();

    }

    else {

        if (routeLayer) {

            map.removeLayer(
                routeLayer
            );

            routeLayer = null;
        }

    }

}


// ============================================================
// HEATMAP TOGGLE
// ============================================================

function updateHeatVisibility() {

    if (!heatLayer) {
        return;
    }


    if (
        document.getElementById(
            "heatToggle"
        ).checked
    ) {

        heatLayer.addTo(
            map
        );

    }

    else {

        map.removeLayer(
            heatLayer
        );

    }

}


// ============================================================
// DRAIN TOGGLE
// ============================================================

function updateDrainVisibility() {

    Object.values(
        drainLayers
    ).forEach(
        layer => {

            if (
                document.getElementById(
                    "drainToggle"
                ).checked
            ) {

                layer.addTo(map);

            }

            else {

                map.removeLayer(
                    layer
                );

            }

        }
    );


    Object.values(
        nodeLayers
    ).forEach(
        layer => {

            if (
                document.getElementById(
                    "drainToggle"
                ).checked
            ) {

                layer.addTo(map);

            }

            else {

                map.removeLayer(
                    layer
                );

            }

        }
    );


    if (
        document.getElementById(
            "drainToggle"
        ).checked
    ) {

        flowAnimations.forEach(
            item => {

                if (
                    item.marker
                ) {
                    item.marker.addTo(
                        map
                    );
                }

            }
        );

    }

    else {

        flowAnimations.forEach(
            item => {

                if (
                    item.marker &&
                    map.hasLayer(
                        item.marker
                    )
                ) {

                    map.removeLayer(
                        item.marker
                    );

                }

            }
        );

    }

}


// ============================================================
// CITIZEN REPORT
// ============================================================

async function submitReport() {

    const type =
        document.getElementById(
            "reportType"
        ).value;


    const location =
        document.getElementById(
            "reportLocation"
        ).value.trim();


    const description =
        document.getElementById(
            "reportDescription"
        ).value.trim();


    const status =
        document.getElementById(
            "reportStatus"
        );


    if (!location) {

        status.textContent =
            "⚠️ Please enter a location.";

        status.style.color =
            "#fca5a5";

        return;
    }


    try {

        const response =
            await fetch(
                "/api/report",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({

                        type:
                            type,

                        location:
                            location,

                        description:
                            description

                    })
                }
            );


        const data =
            await response.json();


        if (
            data.success
        ) {

            status.textContent =
                `✓ Report #${data.report.id} submitted at ${data.report.time}.`;

            status.style.color =
                "#86efac";


            document.getElementById(
                "reportLocation"
            ).value = "";


            document.getElementById(
                "reportDescription"
            ).value = "";

        }

    }

    catch (error) {

        console.error(
            "Report error:",
            error
        );


        status.textContent =
            "Unable to submit report.";

        status.style.color =
            "#fca5a5";

    }

}


// ============================================================
// CENTER MAP
// ============================================================

function centerMap() {

    map.setView(
        [22.553, 88.357],
        13
    );

}


// ============================================================
// RAINFALL SLIDER
// ============================================================

const rainSlider =
    document.getElementById(
        "rainSlider"
    );


if (rainSlider) {

    rainSlider.addEventListener(
        "input",
        function () {

            currentRainfall =
                Number(
                    this.value
                );


            setText(
                "rainValue",
                currentRainfall
            );


            setText(
                "rainfallStat",
                currentRainfall
            );


            // Debounced refresh
            clearTimeout(
                window.rainTimer
            );


            window.rainTimer =
                setTimeout(
                    loadDrains,
                    250
                );

        }
    );

}


// ============================================================
// FORECAST BUTTONS
// ============================================================

document
    .querySelectorAll(
        ".forecast-btn"
    )
    .forEach(
        button => {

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
                                    .remove(
                                        "active"
                                    )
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

        }
    );


// ============================================================
// MAP TOGGLES
// ============================================================

const drainToggle =
    document.getElementById(
        "drainToggle"
    );


if (drainToggle) {

    drainToggle.addEventListener(
        "change",
        updateDrainVisibility
    );

}


const heatToggle =
    document.getElementById(
        "heatToggle"
    );


if (heatToggle) {

    heatToggle.addEventListener(
        "change",
        updateHeatVisibility
    );

}


const routeToggle =
    document.getElementById(
        "routeToggle"
    );


if (routeToggle) {

    routeToggle.addEventListener(
        "change",
        updateRouteLayer
    );

}


// ============================================================
// BUTTON EVENTS
// ============================================================

const simulateButton =
    document.getElementById(
        "simulateButton"
    );


if (simulateButton) {

    simulateButton.addEventListener(
        "click",
        runWhatIf
    );

}


const routeButton =
    document.getElementById(
        "routeButton"
    );


if (routeButton) {

    routeButton.addEventListener(
        "click",
        () => {

            document.getElementById(
                "routeToggle"
            ).checked = true;


            analyzeRoute();

        }
    );

}


const reportButton =
    document.getElementById(
        "reportButton"
    );


if (reportButton) {

    reportButton.addEventListener(
        "click",
        submitReport
    );

}


const locateButton =
    document.getElementById(
        "locateButton"
    );


if (locateButton) {

    locateButton.addEventListener(
        "click",
        centerMap
    );

}


// ============================================================
// START FLOODTWIN
// ============================================================

initializeMap();

loadDrains();


// ============================================================
// AUTOMATIC REFRESH
// ============================================================

setInterval(
    loadDrains,
    30000
);