import { Flag, Navigation } from "lucide-react";
import { colors, Rider } from "./data";

const trail =
  "M-25 618 Q130 580 172 507 T276 435 C301 400 250 370 309 340 S400 369 444 311 S420 218 520 214 S634 246 675 155";
const labels = [
  [444, 311],
  [715, 148],
  [548, 215],
  [276, 435],
  [148, 535],
];
export default function Illustration({
  riders,
  step,
}: {
  riders: Rider[];
  step: number;
}) {
  return (
    <svg
      className="scene"
      viewBox="0 0 860 660"
      preserveAspectRatio="none"
      role="img"
      aria-label="Illustrated practice route to Aliyar Dam"
    >
      <defs>
        <pattern
          id="trees"
          width="42"
          height="36"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M8 12l4-6 4 6m11 16 4-6 4 6"
            stroke="#75ae85"
            opacity=".34"
            fill="none"
            strokeWidth="1.7"
          />
        </pattern>
        <pattern
          id="blocks"
          width="46"
          height="52"
          patternTransform="rotate(-28)"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 0H46M0 0V52" stroke="white" strokeWidth="5" />
          <path d="M5 9h8v13H5zm16-4h18v9H21zM7 30h21v14H7z" fill="#dcd9c9" />
        </pattern>
        <g
          id="hill"
          fill="none"
          stroke="#79af92"
          strokeWidth="1.1"
          opacity=".48"
        >
          {Array.from({ length: 13 }, (_, i) => (
            <path
              key={i}
              transform={"scale(" + (1 - i * 0.072) + ")"}
              d="M-299 -80Q-260 -220 -100 -180C50 -150 137 -270 250 -124S257 44 174 84S104 212 -45 193S-110 85 -250 80Q-340 70 -299 -80Z"
            />
          ))}
        </g>
      </defs>
      <rect width="860" height="660" fill="#e9efd9" />
      <path
        fill="#c1dfbf"
        d="M0 0H665Q690 170 542 152T400 267T135 389T0 534Z"
      />
      <path fill="#abd4b0" d="M0 0H387Q305 101 223 113T114 227L0 318Z" />
      <path fill="#bcdfc3" d="M290 660Q298 540 437 467T601 349T860 290V660Z" />
      <path fill="#acd4b3" d="M394 660Q506 526 637 493T860 348V660Z" />
      <use href="#hill" transform="translate(135 44) rotate(-30) scale(1.48)" />
      <use
        href="#hill"
        transform="translate(739 596) rotate(-33) scale(1.44)"
      />
      <path
        fill="url(#trees)"
        d="M0 0H439L245 237L0 334ZM420 660L860 316V660Z"
      />
      <path
        fill="url(#blocks)"
        d="M0 480L105 416L229 492L190 660H0Z M293 230L378 208L415 288L315 340Z"
      />
      <path
        d="M-40 354Q95 382 137 319T270 304T432 202T555 98L613 -20M458 700Q310 495 215 523T0 572M439 314Q446 423 555 415T710 294T865 287M606 225Q650 310 568 344T494 506T700 595"
        fill="none"
        stroke="#fffef4"
        strokeWidth="6"
      />
      <path
        fill="#88cde5"
        d="M483 -10Q533 40 575 24T688 61Q780 44 783 -32L896 -12V248L829 221Q797 202 779 172T716 122L681 146L676 97L648 72L618 91L625 62L562 48Z"
      />
      <path
        d="M697 129Q774 206 712 236T590 320T420 414T319 592T280 677"
        fill="none"
        stroke="#89cfe5"
        strokeWidth="7"
      />
      <path
        d="M675 155Q686 205 785 225T830 318T762 382T878 475M132 561Q107 502 33 486L-20 421M322 337C280 238 342 160 256 101Q221 30 245 -20"
        fill="none"
        stroke="#fffcf1"
        strokeWidth="10"
      />
      <path d={trail} stroke="white" fill="none" strokeWidth="14" />
      <path d={trail} stroke="#116858" fill="none" strokeWidth="8" />
      <g fontSize="15" fontWeight="750" fill="#55746b" textAnchor="middle">
        <text x="180" y="177" transform="rotate(-15 180 177)" letterSpacing="3">
          ANAMALAI
        </text>
        <text x="662" y="522" transform="rotate(-23 662 522)" letterSpacing="3">
          WESTERN GHATS
        </text>
        <text x="758" y="75" fill="#367d97" fontStyle="italic">
          Aliyar Reservoir
        </text>
        <text x="350" y="481">
          Kottur
        </text>
        <text x="595" y="371">
          Monkey Falls
        </text>
      </g>
      <g transform="translate(675 155)">
        <circle
          r="62"
          fill="#ff823c"
          fillOpacity=".15"
          stroke="#f48a46"
          strokeDasharray="6 5"
          strokeWidth="2"
        />
        <rect x="-139" y="-76" width="128" height="36" rx="12" fill="#132f2b" />
        <text
          x="-75"
          y="-53"
          textAnchor="middle"
          fontWeight="800"
          fontSize="16"
          fill="white"
        >
          Aliyar Dam
        </text>
        <path
          d="M0 0Q-25 -24 -25 -37A25 25 0 0 1 25 -37Q25 -24 0 0Z"
          stroke="white"
          strokeWidth="3"
          fill="#f66b2e"
        />
        <Flag x="-11" y="-48" color="white" size={22} />
      </g>
      {labels.map(([x, y], i) => (
        <g
          key={i}
          style={{
            transform:
              "translate(" +
              (step && !i ? 646 : x) +
              "px," +
              (step && !i ? 169 : y) +
              "px)",
            transition: "transform 1s ease",
          }}
        >
          {!i && <circle r="43" fill="#206cef" opacity=".16" />}
          <circle
            r={i ? 20 : 26}
            stroke="white"
            strokeWidth="4"
            fill={colors[i]}
          />
          {i ? (
            <text
              y="6"
              textAnchor="middle"
              fill="white"
              fontSize="17"
              fontWeight="800"
            >
              {riders[i].name[0]}
            </text>
          ) : (
            <Navigation x="-13" y="-12" color="white" fill="white" size="24" />
          )}
          <text
            x={i === 1 ? 59 : 0}
            y={i === 1 ? 6 : 43}
            textAnchor="middle"
            fill="#0b3932"
            stroke="#fff"
            strokeWidth="4"
            paintOrder="stroke"
            fontSize="16"
            fontWeight="800"
          >
            {i ? riders[i].name : "You"}
          </text>
        </g>
      ))}
    </svg>
  );
}
