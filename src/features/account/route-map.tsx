// Real positions, so the shape is Ghana's. [longitude, latitude]
const cities = {
  Accra: [-0.2131, 5.5711],
  Kumasi: [-1.6163, 6.6884],
  Takoradi: [-1.7554, 4.8965],
  "Cape Coast": [-1.2795, 5.1315],
  Tamale: [-0.8393, 9.4008],
  Sunyani: [-2.3123, 7.3349],
  Ho: [0.4703, 6.6119],
  Techiman: [-1.9344, 7.5909],
  Bolgatanga: [-0.8514, 10.7856],
  Wa: [-2.5099, 10.0601],
} as const;

type City = keyof typeof cities;

/** How the curve leans, and the seconds a bus takes. */
const routes: [from: City, to: City, bend: number, seconds: number][] = [
  ["Accra", "Kumasi", 0.16, 7],
  ["Accra", "Cape Coast", 0.12, 5],
  ["Cape Coast", "Takoradi", 0.12, 4],
  ["Ho", "Accra", 0.16, 5],
  ["Kumasi", "Sunyani", 0.14, 4],
  ["Kumasi", "Techiman", -0.12, 4],
  ["Takoradi", "Kumasi", 0.14, 7],
  ["Techiman", "Tamale", -0.14, 8],
  ["Tamale", "Bolgatanga", 0.12, 5],
  ["Techiman", "Wa", 0.12, 9],
];

const labelsOnLeft = new Set<City>(["Sunyani", "Techiman", "Wa"]);
const hubs = new Set<City>(["Accra", "Kumasi", "Tamale"]);

// The country's border, simplified. [longitude, latitude]
const border = [
  [0.02, 11.02],
  [-0.05, 10.71],
  [0.37, 10.19],
  [0.37, 9.47],
  [0.46, 8.68],
  [0.71, 8.31],
  [0.49, 7.41],
  [0.57, 6.91],
  [0.84, 6.28],
  [1.06, 5.93],
  [-0.51, 5.34],
  [-1.06, 5.0],
  [-1.96, 4.71],
  [-2.86, 4.99],
  [-2.81, 5.39],
  [-3.24, 6.25],
  [-2.98, 7.38],
  [-2.56, 8.22],
  [-2.83, 9.64],
  [-2.96, 10.4],
  [-2.94, 10.96],
  [-1.2, 11.01],
  [-0.76, 10.94],
  [-0.44, 11.1],
] as const;
const country = border
  .map((point) => {
    const { x, y } = project(point);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  })
  .join(" ");

const place = (city: City) => project(cities[city]);

function project([longitude, latitude]: readonly [number, number]) {
  return { x: 150 + (longitude + 2.7) * 105, y: 40 + (11 - latitude) * 105 };
}

function curve(from: City, to: City, bend: number) {
  const a = place(from);
  const b = place(to);
  const x = (a.x + b.x) / 2 - (b.y - a.y) * bend;
  const y = (a.y + b.y) / 2 + (b.x - a.x) * bend;
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${x.toFixed(1)} ${y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/** Buses moving between Ghana's cities. Decoration: it doesn't show real trips. */
export function RouteMap({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="80 15 480 700"
      preserveAspectRatio="xMaxYMid meet"
      className={className}
    >
      <defs>
        <pattern id="map-dots" width={11} height={11} patternUnits="userSpaceOnUse">
          <circle cx={5.5} cy={5.5} r={1.3} fill="#ffffff" fillOpacity={0.17} />
        </pattern>
        {/* The south-west fades out, where the headline sits. */}
        <radialGradient id="map-fade" gradientUnits="userSpaceOnUse" cx={80} cy={715} r={250}>
          <stop offset="0.5" stopColor="#ffffff" stopOpacity={0} />
          <stop offset="1" stopColor="#ffffff" />
        </radialGradient>
        <mask id="map-mask" maskUnits="userSpaceOnUse" x={80} y={15} width={480} height={700}>
          <rect x={80} y={15} width={480} height={700} fill="url(#map-fade)" />
        </mask>
        <linearGradient id="bus-tail">
          <stop offset="0" stopColor="#ff6b00" stopOpacity={0} />
          <stop offset="1" stopColor="#ff6b00" />
        </linearGradient>
      </defs>
      <polygon
        points={country}
        mask="url(#map-mask)"
        fill="url(#map-dots)"
        stroke="#ffffff"
        strokeOpacity={0.14}
        strokeWidth={1.25}
        strokeLinejoin="round"
        className="fade-in animate-in duration-1000"
      />
      {routes.map(([from, to, bend], index) => (
        <path
          key={`${from}-${to}`}
          d={curve(from, to, bend)}
          fill="none"
          stroke="#5c5c5c"
          strokeWidth={1.5}
          pathLength={100}
          className="draw-route"
          style={{ animationDelay: `${200 + index * 90}ms` }}
        />
      ))}
      {/* The buses set off once the routes are drawn. With reduced motion they're hidden. */}
      <g className="fade-in fill-mode-backwards animate-in delay-1400 duration-700 motion-reduce:hidden">
        {routes.map(([from, to, bend, seconds], index) => {
          const timing = {
            dur: `${seconds}s`,
            begin: `${index * -1.7}s`,
            repeatCount: "indefinite",
          };
          const end = place(to);
          return (
            <g key={`${from}-${to}`}>
              {hubs.has(to) && (
                // The city answers as a bus arrives.
                <circle cx={end.x} cy={end.y} r={6} fill="none" stroke="#ff6b00" strokeWidth={1.5}>
                  <animate attributeName="r" values="6;26;26" keyTimes="0;0.25;1" {...timing} />
                  <animate
                    attributeName="stroke-opacity"
                    values="0.8;0;0"
                    keyTimes="0;0.25;1"
                    {...timing}
                  />
                </circle>
              )}
              <g>
                <path d="M-34 0L0 -1.7V1.7Z" fill="url(#bus-tail)" />
                <circle r={6} fill="#ff6b00" fillOpacity={0.25} />
                <circle r={2.8} fill="#ffd9bd" />
                <animateMotion path={curve(from, to, bend)} rotate="auto" {...timing} />
                <animate
                  attributeName="opacity"
                  values="0;1;1;0"
                  keyTimes="0;0.14;0.94;1"
                  {...timing}
                />
              </g>
            </g>
          );
        })}
      </g>
      {(Object.keys(cities) as City[]).map((city) => {
        const { x, y } = place(city);
        const hub = hubs.has(city);
        const left = labelsOnLeft.has(city);
        return (
          <g key={city}>
            {hub && <circle cx={x} cy={y} r={13} fill="#ff6b00" opacity={0.16} />}
            <circle
              cx={x}
              cy={y}
              r={hub ? 5.5 : 4}
              fill={hub ? "#ff6b00" : "#ffffff"}
              stroke="#0a0a0a"
              strokeWidth={2}
            />
            <text
              x={x + (left ? -14 : 14) * (hub ? 1.4 : 1)}
              y={y + 5}
              textAnchor={left ? "end" : "start"}
              fill={hub ? "#ffffff" : "#b3b3b3"}
              fontSize={hub ? 16 : 14}
              fontWeight={hub ? 600 : 400}
            >
              {city}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
