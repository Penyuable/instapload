import React from 'react';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';

export function PlatformDonut({total, share}:{total:number|null;share:number}) {
  return <Svg width={145} height={145} viewBox="0 0 145 145">
    <Circle cx="72.5" cy="72.5" r="54" stroke="#efecf7" strokeWidth="16" fill="none" />
    {total !== null && total > 0 && share > 0 && <Circle cx="72.5" cy="72.5" r="54" stroke="#9981df" strokeWidth="16" fill="none" strokeDasharray={`${share*339.3} 339.3`} transform="rotate(-90 72.5 72.5)" strokeLinecap="round" />}
    <SvgText x="72.5" y="73" textAnchor="middle" fill="#252c43" fontSize="23" fontWeight="700">{total===null?'—':new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1}).format(total)}</SvgText>
    <SvgText x="72.5" y="93" textAnchor="middle" fill="#858b9d" fontSize="10">{total===null?'belum ada views':'total tayangan'}</SvgText>
  </Svg>;
}
