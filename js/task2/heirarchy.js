// Hierarchy Chart: Sunburst showing World -> Continent -> Country
// API Focus: d3-hierarchy, d3-drag, filtering integration
// Interactive: Hovering continents filters bubble chart opacity

// Country to Continent mapping
const countryToContinent = {
	'afg': 'Asia', 'alb': 'Europe', 'dza': 'Africa', 'ago': 'Africa', 'arg': 'South America',
	'arm': 'Asia', 'aus': 'Oceania', 'aut': 'Europe', 'aze': 'Asia', 'bgd': 'Asia',
	'blr': 'Europe', 'bel': 'Europe', 'blz': 'North America', 'ben': 'Africa', 'bol': 'South America',
	'bih': 'Europe', 'bwa': 'Africa', 'bra': 'South America', 'bgr': 'Europe', 'bfa': 'Africa',
	'bdi': 'Africa', 'khm': 'Asia', 'cmr': 'Africa', 'can': 'North America', 'cpv': 'Africa',
	'caf': 'Africa', 'tcd': 'Africa', 'chl': 'South America', 'chn': 'Asia', 'col': 'South America',
	'com': 'Africa', 'cog': 'Africa', 'cod': 'Africa', 'cri': 'North America', 'hrv': 'Europe',
	'cub': 'North America', 'cyp': 'Europe', 'cze': 'Europe', 'dnk': 'Europe', 'dji': 'Africa',
	'dom': 'North America', 'ecu': 'South America', 'egy': 'Africa', 'slv': 'North America', 'gnq': 'Africa',
	'eri': 'Africa', 'est': 'Europe', 'eth': 'Africa', 'fji': 'Oceania', 'fin': 'Europe',
	'fra': 'Europe', 'gab': 'Africa', 'gmb': 'Africa', 'geo': 'Asia', 'deu': 'Europe',
	'gha': 'Africa', 'grc': 'Europe', 'gtm': 'North America', 'gin': 'Africa', 'gnb': 'Africa',
	'guy': 'South America', 'hti': 'North America', 'hnd': 'North America', 'hun': 'Europe', 'isl': 'Europe',
	'ind': 'Asia', 'idn': 'Asia', 'irn': 'Asia', 'irq': 'Asia', 'irl': 'Europe',
	'isr': 'Asia', 'ita': 'Europe', 'civ': 'Africa', 'jam': 'North America', 'jpn': 'Asia',
	'jor': 'Asia', 'kaz': 'Asia', 'ken': 'Africa', 'prk': 'Asia', 'kor': 'Asia',
	'kwt': 'Asia', 'kgz': 'Asia', 'lao': 'Asia', 'lva': 'Europe', 'lbn': 'Asia',
	'lso': 'Africa', 'lbr': 'Africa', 'lby': 'Africa', 'lie': 'Europe', 'ltu': 'Europe',
	'lux': 'Europe', 'mdg': 'Africa', 'mwi': 'Africa', 'mys': 'Asia', 'mdv': 'Asia',
	'mli': 'Africa', 'mlt': 'Europe', 'mrt': 'Africa', 'mus': 'Africa', 'mex': 'North America',
	'mda': 'Europe', 'mco': 'Europe', 'mng': 'Asia', 'mne': 'Europe', 'mar': 'Africa',
	'moz': 'Africa', 'mmr': 'Asia', 'nam': 'Africa', 'npl': 'Asia', 'nld': 'Europe',
	'nzl': 'Oceania', 'nic': 'North America', 'ner': 'Africa', 'nga': 'Africa', 'nor': 'Europe',
	'omn': 'Asia', 'pak': 'Asia', 'pan': 'North America', 'png': 'Oceania', 'pry': 'South America',
	'per': 'South America', 'phl': 'Asia', 'pol': 'Europe', 'prt': 'Europe', 'qat': 'Asia',
	'rou': 'Europe', 'rus': 'Europe', 'rwa': 'Africa', 'kna': 'North America', 'lca': 'North America',
	'vct': 'North America', 'wsm': 'Oceania', 'smr': 'Europe', 'stp': 'Africa', 'sau': 'Asia',
	'sen': 'Africa', 'srb': 'Europe', 'syc': 'Africa', 'sle': 'Africa', 'sgp': 'Asia',
	'svk': 'Europe', 'svn': 'Europe', 'slb': 'Oceania', 'som': 'Africa', 'zaf': 'Africa',
	'ssd': 'Africa', 'esp': 'Europe', 'lka': 'Asia', 'sdn': 'Africa', 'sur': 'South America',
	'swz': 'Africa', 'swe': 'Europe', 'che': 'Europe', 'syr': 'Asia', 'twn': 'Asia',
	'tjk': 'Asia', 'tza': 'Africa', 'tha': 'Asia', 'tls': 'Asia', 'tgo': 'Africa',
	'ton': 'Oceania', 'tto': 'North America', 'tun': 'Africa', 'tur': 'Asia', 'tkm': 'Asia',
	'uga': 'Africa', 'ukr': 'Europe', 'are': 'Asia', 'gbr': 'Europe', 'usa': 'North America',
	'ury': 'South America', 'uzb': 'Asia', 'vut': 'Oceania', 'ven': 'South America', 'vnm': 'Asia',
	'yem': 'Asia', 'zmb': 'Africa', 'zwe': 'Africa'
};

// State for tracking sunburst hover
let currentHoveredContinent = null;

// Wait for data to be loaded
const checkHierarchyInterval = setInterval(() => {
	if (typeof allData !== 'undefined' && Object.keys(allData).length > 0 && typeof years !== 'undefined' && years.length > 0) {
		clearInterval(checkHierarchyInterval);
		initializeSunburst();
		enhanceSliderWithDrag();
	}
}, 100);

function initializeSunburst() {
	const width = 800;
	const height = 800;
	const radius = Math.min(width, height) / 2 - 10;

	const svg = d3.select("#sunburstChart")
		.attr("viewBox", `-${width/2} -${height/2} ${width} ${height}`);

	// Clear previous content
	svg.selectAll("*").remove();

	// Get current year data (default to 1960)
	const yearData = allData[currentYear] || allData[1960] || {};
	
	// Build hierarchy structure: World -> Continent -> Country
	const hierarchyData = {
		name: "World",
		children: buildHierarchy(yearData)
	};

	// Create hierarchy layout
	const root = d3.hierarchy(hierarchyData)
		.sum(d => 1)
		.sort((a, b) => b.value - a.value);

	const partition = d3.partition()
		.size([2 * Math.PI, radius]);

	partition(root);

	// Color scales
	const continentColors = {
		'Africa': '#FF6B6B',
		'Asia': '#4ECDC4',
		'Europe': '#45B7D1',
		'North America': '#FFA07A',
		'South America': '#98D8C8',
		'Oceania': '#F7DC6F'
	};

	// Create arcs
	const arc = d3.arc()
		.startAngle(d => d.x0)
		.endAngle(d => d.x1)
		.innerRadius(d => d.y0)
		.outerRadius(d => d.y1);

	// Add slices
	const slices = svg.selectAll(".sunburst-slice")
		.data(root.descendants().filter(d => d.depth > 0))
		.join("path")
		.attr("class", "sunburst-slice")
		.attr("d", arc)
		.attr("fill", d => {
			if (d.depth === 1) return continentColors[d.data.name] || "#ccc";
			return d3.color(continentColors[d.parent.data.name] || "#ccc").brighter(1.3);
		})
		.style("cursor", "pointer")
		.on("mouseover", function(event, d) {
			if (d.depth === 1) {
				// Continent hover - filter bubbles
				const continent = d.data.name;
				currentHoveredContinent = continent;
				highlightContinent(continent);
				
				// Highlight the continent slice
				d3.select(this).style("opacity", 1).style("filter", "brightness(1.2)");
			}
		})
		.on("mouseout", function(event, d) {
			if (d.depth === 1) {
				currentHoveredContinent = null;
				resetBubbleOpacity();
				d3.select(this).style("opacity", 0.9).style("filter", "brightness(1)");
			}
		});

	// Add labels
	const labels = svg.selectAll(".sunburst-label")
		.data(root.descendants().filter(d => d.depth > 0 && d.x1 - d.x0 > 0.15))
		.join("text")
		.attr("class", d => d.depth === 1 ? "sunburst-label continent-label" : "sunburst-label")
		.attr("transform", d => {
			const x = (d.x0 + d.x1) / 2 * 180 / Math.PI - 90;
			const y = (d.y0 + d.y1) / 2;
			return `rotate(${x})translate(${y},0)`;
		})
		.attr("text-anchor", "middle")
		.text(d => d.depth === 1 ? d.data.name : d.data.name.length > 10 ? d.data.name.substring(0, 8) : d.data.name)
		.attr("dy", "0.31em")
		.style("pointer-events", "none");

	// Store reference for external use
	window.sunburstSlices = slices;
	window.initializeSunburst = function() {
		// Rebuild sunburst when year changes
		const width = 800;
		const height = 800;
		const radius = Math.min(width, height) / 2 - 10;

		const svg = d3.select("#sunburstChart")
			.attr("viewBox", `-${width/2} -${height/2} ${width} ${height}`);

		// Clear previous content
		svg.selectAll("*").remove();

		// Get current year data
		const yearData = allData[currentYear] || allData[1960] || {};
		
		// Build hierarchy structure: World -> Continent -> Country
		const hierarchyData = {
			name: "World",
			children: buildHierarchy(yearData)
		};

		// Create hierarchy layout
		const root = d3.hierarchy(hierarchyData)
			.sum(d => 1)
			.sort((a, b) => b.value - a.value);

		const partition = d3.partition()
			.size([2 * Math.PI, radius]);

		partition(root);

		// Color scales
		const continentColors = {
			'Africa': '#FF6B6B',
			'Asia': '#4ECDC4',
			'Europe': '#45B7D1',
			'North America': '#FFA07A',
			'South America': '#98D8C8',
			'Oceania': '#F7DC6F'
		};

		// Create arcs
		const arc = d3.arc()
			.startAngle(d => d.x0)
			.endAngle(d => d.x1)
			.innerRadius(d => d.y0)
			.outerRadius(d => d.y1);

		// Add slices
		const newSlices = svg.selectAll(".sunburst-slice")
			.data(root.descendants().filter(d => d.depth > 0))
			.join("path")
			.attr("class", "sunburst-slice")
			.attr("d", arc)
			.attr("fill", d => {
				if (d.depth === 1) return continentColors[d.data.name] || "#ccc";
				return d3.color(continentColors[d.parent.data.name] || "#ccc").brighter(1.3);
			})
			.style("cursor", "pointer")
			.on("mouseover", function(event, d) {
				if (d.depth === 1) {
					const continent = d.data.name;
					currentHoveredContinent = continent;
					highlightContinent(continent);
					d3.select(this).style("opacity", 1).style("filter", "brightness(1.2)");
				}
			})
			.on("mouseout", function(event, d) {
				if (d.depth === 1) {
					currentHoveredContinent = null;
					resetBubbleOpacity();
					d3.select(this).style("opacity", 0.9).style("filter", "brightness(1)");
				}
			});

		// Add labels
		svg.selectAll(".sunburst-label")
			.data(root.descendants().filter(d => d.depth > 0 && d.x1 - d.x0 > 0.15))
			.join("text")
			.attr("class", d => d.depth === 1 ? "sunburst-label continent-label" : "sunburst-label")
			.attr("transform", d => {
				const x = (d.x0 + d.x1) / 2 * 180 / Math.PI - 90;
				const y = (d.y0 + d.y1) / 2;
				return `rotate(${x})translate(${y},0)`;
			})
			.attr("text-anchor", "middle")
			.text(d => d.depth === 1 ? d.data.name : d.data.name.length > 10 ? d.data.name.substring(0, 8) : d.data.name)
			.attr("dy", "0.31em")
			.style("pointer-events", "none");
	};
}

function buildHierarchy(yearData) {
	const continents = {};

	// Group countries by continent
	Object.entries(yearData).forEach(([countryCode, countryData]) => {
		const continent = countryToContinent[countryCode] || "Unknown";
		if (!continents[continent]) {
			continents[continent] = [];
		}
		continents[continent].push({
			name: countryData.name,
			code: countryCode,
			lifeExp: countryData.lifeExp
		});
	});

	// Convert to array format
	return Object.entries(continents).map(([continent, countries]) => ({
		name: continent,
		children: countries
	}));
}

function highlightContinent(continent) {
	const bubbles = d3.selectAll(".bubble");
	bubbles.style("opacity", d => {
		const countryContinence = countryToContinent[d.country] || "Unknown";
		return countryContinence === continent ? 1 : 0.1;
	});
}

function resetBubbleOpacity() {
	d3.selectAll(".bubble").style("opacity", 0.8);
}

function enhanceSliderWithDrag() {
	const sliderContainer = d3.select("#motion-controls");
	
	// Create a custom draggable slider handle if it doesn't exist
	const sliderHandle = sliderContainer.selectAll(".slider-handle").data([0]);
	
	// Create drag behavior
	const drag = d3.drag()
		.on("start", function() {
			// Stop animation when dragging starts
			if (typeof isPlaying !== 'undefined' && isPlaying) {
				if (typeof togglePlay !== 'undefined') {
					togglePlay();
				}
			}
		})
		.on("drag", function(event) {
			const slider = d3.select("#yearSlider").node();
			if (!slider || !years || years.length === 0) return;
			
			// Calculate year based on mouse position relative to slider
			const rect = slider.getBoundingClientRect();
			const relativeX = event.x - rect.left;
			const percent = Math.max(0, Math.min(1, relativeX / rect.width));
			
			const year = Math.round(years[0] + percent * (years[years.length - 1] - years[0]));
			const clampedYear = Math.max(years[0], Math.min(years[years.length - 1], year));
			
			// Update slider and all visualizations
			currentYear = clampedYear;
			slider.value = clampedYear;
			
			// Update all displays
			d3.select("#yearDisplay").text(clampedYear);
			
			if (typeof updateChart !== 'undefined') {
				updateChart(clampedYear);
			}
			if (typeof updateChoroplethMap !== 'undefined') {
				updateChoroplethMap(clampedYear);
			}
			if (typeof updateSunburstYear !== 'undefined') {
				updateSunburstYear(clampedYear);
			}
		})
		.on("end", function() {
			// Animation can resume if user wants
		});
	
	// Apply drag to the slider element
	d3.select("#yearSlider").call(drag);
	
	// Also add visual feedback on drag
	d3.select("#yearSlider")
		.style("cursor", "grab")
		.on("mousedown", function() {
			d3.select(this).style("cursor", "grabbing");
		})
		.on("mouseup", function() {
			d3.select(this).style("cursor", "grab");
		});
}
