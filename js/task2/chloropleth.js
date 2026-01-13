// Choropleth Map: World Map colored by Life Expectancy
// API Focus: d3-geo, d3-scale-chromatic
// Synchronized with Motion Chart - updates as year/animation changes

// Mapping from ISO3166-1-Alpha-3 to lowercase 3-letter country codes
const iso3ToCode = {
	'AFG': 'afg', 'ALB': 'alb', 'DZA': 'dza', 'AGO': 'ago', 'ARG': 'arg',
	'ARM': 'arm', 'AUS': 'aus', 'AUT': 'aut', 'AZE': 'aze', 'BGD': 'bgd',
	'BLR': 'blr', 'BEL': 'bel', 'BLZ': 'blz', 'BEN': 'ben', 'BOL': 'bol',
	'BIH': 'bih', 'BWA': 'bwa', 'BRA': 'bra', 'BGR': 'bgr', 'BFA': 'bfa',
	'BDI': 'bdi', 'KHM': 'khm', 'CMR': 'cmr', 'CAN': 'can', 'CPV': 'cpv',
	'CAF': 'caf', 'TCD': 'tcd', 'CHL': 'chl', 'CHN': 'chn', 'COL': 'col',
	'COM': 'com', 'COG': 'cog', 'COD': 'cod', 'CRI': 'cri', 'HRV': 'hrv',
	'CUB': 'cub', 'CYP': 'cyp', 'CZE': 'cze', 'DNK': 'dnk', 'DJI': 'dji',
	'DOM': 'dom', 'ECU': 'ecu', 'EGY': 'egy', 'SLV': 'slv', 'GNQ': 'gnq',
	'ERI': 'eri', 'EST': 'est', 'ETH': 'eth', 'FJI': 'fji', 'FIN': 'fin',
	'FRA': 'fra', 'GAB': 'gab', 'GMB': 'gmb', 'GEO': 'geo', 'DEU': 'deu',
	'GHA': 'gha', 'GRC': 'grc', 'GTM': 'gtm', 'GIN': 'gin', 'GNB': 'gnb',
	'GUY': 'guy', 'HTI': 'hti', 'HND': 'hnd', 'HUN': 'hun', 'ISL': 'isl',
	'IND': 'ind', 'IDN': 'idn', 'IRN': 'irn', 'IRQ': 'irq', 'IRL': 'irl',
	'ISR': 'isr', 'ITA': 'ita', 'CIV': 'civ', 'JAM': 'jam', 'JPN': 'jpn',
	'JOR': 'jor', 'KAZ': 'kaz', 'KEN': 'ken', 'PRK': 'prk', 'KOR': 'kor',
	'KWT': 'kwt', 'KGZ': 'kgz', 'LAO': 'lao', 'LVA': 'lva', 'LBN': 'lbn',
	'LSO': 'lso', 'LBR': 'lbr', 'LBY': 'lby', 'LIE': 'lie', 'LTU': 'ltu',
	'LUX': 'lux', 'MDG': 'mdg', 'MWI': 'mwi', 'MYS': 'mys', 'MDV': 'mdv',
	'MLI': 'mli', 'MLT': 'mlt', 'MRT': 'mrt', 'MUS': 'mus', 'MEX': 'mex',
	'MDA': 'mda', 'MCO': 'mco', 'MNG': 'mng', 'MNE': 'mne', 'MAR': 'mar',
	'MOZ': 'moz', 'MMR': 'mmr', 'NAM': 'nam', 'NPL': 'npl', 'NLD': 'nld',
	'NZL': 'nzl', 'NIC': 'nic', 'NER': 'ner', 'NGA': 'nga', 'NOR': 'nor',
	'OMN': 'omn', 'PAK': 'pak', 'PAN': 'pan', 'PNG': 'png', 'PRY': 'pry',
	'PER': 'per', 'PHL': 'phl', 'POL': 'pol', 'PRT': 'prt', 'QAT': 'qat',
	'ROU': 'rou', 'RUS': 'rus', 'RWA': 'rwa', 'KNA': 'kna', 'LCA': 'lca',
	'VCT': 'vct', 'WSM': 'wsm', 'SMR': 'smr', 'STP': 'stp', 'SAU': 'sau',
	'SEN': 'sen', 'SRB': 'srb', 'SYC': 'syc', 'SLE': 'sle', 'SGP': 'sgp',
	'SVK': 'svk', 'SVN': 'svn', 'SLB': 'slb', 'SOM': 'som', 'ZAF': 'zaf',
	'SSD': 'ssd', 'ESP': 'esp', 'LKA': 'lka', 'SDN': 'sdn', 'SUR': 'sur',
	'SWZ': 'swz', 'SWE': 'swe', 'CHE': 'che', 'SYR': 'syr', 'TWN': 'twn',
	'TJK': 'tjk', 'TZA': 'tza', 'THA': 'tha', 'TLS': 'tls', 'TGO': 'tgo',
	'TON': 'ton', 'TTO': 'tto', 'TUN': 'tun', 'TUR': 'tur', 'TKM': 'tkm',
	'UGA': 'uga', 'UKR': 'ukr', 'ARE': 'are', 'GBR': 'gbr', 'USA': 'usa',
	'URY': 'ury', 'UZB': 'uzb', 'VUT': 'vut', 'VEN': 'ven', 'VNM': 'vnm',
	'YEM': 'yem', 'ZMB': 'zmb', 'ZWE': 'zwe'
};

// Wait for motion chart data to be loaded
const checkDataInterval = setInterval(() => {
	if (typeof allData !== 'undefined' && Object.keys(allData).length > 0) {
		clearInterval(checkDataInterval);
		initializeChoropleth();
	}
}, 100);

function initializeChoropleth() {
	const width = 1200;
	const height = 600;

	// Create SVG
	const svg = d3.select("#choroplethMap").attr("viewBox", `0 0 ${width} ${height}`).attr("preserveAspectRatio", "xMidYMid meet");

	// Set up projection
	const projection = d3.geoNaturalEarth1().fitSize([width, height], { type: "Sphere" });

	const pathGenerator = d3.geoPath(projection);

	// Color scale for life expectancy
	const colorScale = d3.scaleSequential(d3.interpolateYlGn).domain([40, 85]);

	// Create legend bar
	const legendBar = d3.select("#legendBar");
	const numSegments = 20;
	for (let i = 0; i < numSegments; i++) {
		const value = 40 + (45 / numSegments) * i;
		legendBar.append("div").attr("class", "legend-bar-segment").style("background-color", colorScale(value));
	}

	// Load world GeoJSON
	d3.json("data/world.geojson").then(geojson => {
		// Create country groups
		const countries = svg.selectAll(".country")
			.data(geojson.features).join("path").attr("class", "country").attr("d", pathGenerator).style("fill", "#e0e0e0"); // Default color

		// Create tooltip
		const tooltip = d3.select("body").append("div")
			.attr("class", "tooltip")
			.style("opacity", 0);

		// Add hover effects and tooltip
		countries.on("mouseover", function(event, d) {
			d3.select(this)
				.style("stroke", "#333")
				.style("stroke-width", 1.5);

			// Get country code from ISO3166-1-Alpha-3
			const iso3 = d.properties['ISO3166-1-Alpha-3'];
			const countryCode = iso3ToCode[iso3];
			const currentYearData = allData[currentYear] || {};
			const countryData = currentYearData[countryCode];

			if (countryData) {
				tooltip.transition().duration(200).style("opacity", 1);
				tooltip.html(`
					<strong>${countryData.name}</strong><br/>
					Life Expectancy: ${countryData.lifeExp.toFixed(1)} years<br/>
					Year: ${currentYear}
				`)
					.style("left", (event.pageX + 10) + "px")
					.style("top", (event.pageY - 28) + "px");
			}
		})
		.on("mouseout", function() {
			d3.select(this)
				.style("stroke", "#fff")
				.style("stroke-width", 0.5);
			tooltip.transition().duration(200).style("opacity", 0);
		});

		// Function to update map colors
		window.updateChoroplethMap = function(year) {
			const yearData = allData[year];
			if (!yearData) return;

			countries.transition()
				.duration(500)
				.style("fill", function(d) {
					const iso3 = d.properties['ISO3166-1-Alpha-3'];
					const countryCode = iso3ToCode[iso3];
					const data = yearData[countryCode];
					return data ? colorScale(data.lifeExp) : "#e0e0e0";
				});
		};

		// Initial render
		updateChoroplethMap(currentYear);

		// Listen for year changes from motion chart
		const observer = new MutationObserver(() => {
			updateChoroplethMap(currentYear);
		});

		// Also update when the year display changes
		const yearDisplay = document.getElementById("yearDisplay");
		if (yearDisplay) {
			observer.observe(yearDisplay, { childList: true });
		}

		// Update on slider input
		const yearSlider = document.getElementById("yearSlider");
		if (yearSlider) {
			// Override the original slider handler to also update choropleth
			const originalOnInput = yearSlider.onchange;
			yearSlider.addEventListener("change", () => {
				updateChoroplethMap(currentYear);
			});
		}
	}).catch(err => console.error("Error loading GeoJSON:", err));
}
