import Svg, { Circle, G, Path, Rect } from "react-native-svg";

function Rider({ x, y, scale, coat }: { x: number; y: number; scale: number; coat: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M-26 1Q0-7 26 1Q0 6-26 1" fill="#0A2929" opacity={0.6} />
      <Rect x={-5} y={-22} width={10} height={24} rx={5} fill="#071F22" />
      <Path d="M-9-9L-15-28H15L9-9Z" fill="#112827" stroke="#678984" strokeWidth={2} />
      <Rect x={-7} y={-20} width={14} height={4} rx={2} fill="#FF7456" />
      <Path d="M-18-36H18M-14-36L-21-42M14-36L21-42" stroke="#082828" strokeWidth={3} />
      <Path d="M-20-35L-11-49Q0-55 11-49L20-35L15-32L11-39L9-25H-9L-11-39L-15-32Z" fill={coat} />
      <Rect x={-8} y={-48} width={16} height={20} rx={5} fill="#103B33" />
      <Path d="M-5-39H5" stroke={coat} strokeWidth={2} />
      <Circle cy={-56} r={9} fill="#082624" />
      <Path d="M-8-56Q0-61 8-56V-53Q0-55-8-53Z" fill="#E8F6E2" />
    </G>
  );
}

export function Scenery() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 380 340" preserveAspectRatio="xMidYMid slice">
      <Rect width={380} height={340} fill="#F1EACF" />
      <Circle cx={255} cy={87} r={48} fill="#FFA872" />
      <Path d="M0 116L61 72L119 104L205 53L300 123L354 85L380 100V320H0Z" fill="#9ABFB1" />
      <Path d="M0 96L94 139L155 100L229 149L313 105L380 136V340H0Z" fill="#508E7D" />
      <Path d="M0 146Q123 109 184 173Q265 195 380 124V340H0Z" fill="#257266" />
      <Path d="M0 190Q94 148 210 175T380 167V340H0Z" fill="#91BB79" />
      <Path d="M-20 303Q76 185 189 183T400 201V340H-20Z" fill="#588E62" />
      <Path d="M55 340Q30 270 196 236C326 211 97 194 216 168C125 196 362 199 248 244Q129 296 276 340Z" fill="#D2E7B0" />
      <Path d="M66 340Q40 270 203 237C332 208 106 194 216 168C122 196 353 200 242 243Q115 296 261 340Z" fill="#24484B" />
      <Path d="M161 340C32 258 291 252 267 219Q260 211 206 199" stroke="#F5E8BE" strokeWidth={2.7} strokeDasharray="13 11" fill="none" />
      <Path d="M0 251L71 236L33 297L12 340H0ZM380 204L300 263L258 291L321 340H380Z" fill="#184E42" />
      {[8, 42, 71, 117, 300, 340, 372].map((x, i) => (
        <G key={x} transform={`translate(${x} ${[278,247,222,198,204,254,295][i]}) scale(${[2.2,1.2,0.85,0.5,0.7,1.35,2.4][i]})`}>
          <Path d="M0-70L-14-33H-8L-20-11H-3V0H3V-11H20L8-33H14Z" fill="#0D453D" />
        </G>
      ))}
      <Rider x={237} y={232} scale={0.39} coat="#FFD5A4" />
      <Rider x={129} y={279} scale={0.68} coat="#FFFFFF" />
      <Rider x={174} y={319} scale={1.06} coat="#BFFA6A" />
      <Path d="M53 44Q61 42 65 48Q69 40 77 41M86 32Q91 32 95 35Q99 30 104 30" stroke="#245458" strokeWidth={2} fill="none" />
    </Svg>
  );
}
