// Public source inventory. Forecast points and river stations have different footprints.
const ny=['511NY','https://511ny.org/'];
const hunter='https://www.huntermtn.com/the-mountain/mountain-conditions/';
export const sources={
 'lake-placid':{
  name:'Lake Placid',point:[44.29,-73.97],locations:[[44.29,-73.97],[44.3655,-73.9029]],roads:ny,
  forecasts:[['Lake Placid village','BTV/65,44'],['Whiteface Mountain','BTV/67,48']],
  stations:[['04275500','Ausable near Au Sable Forks'],['04274185','White Brook near Wilmington']],
  reports:[['whiteface','Whiteface · snow, lifts & trails','https://whiteface.com/mountain/conditions/']],
  notices:[['Adirondack trail notices','https://dec.ny.gov/things-to-do/hiking/adirondack-backcountry']]
 },
 'windham-hunter':{
  name:'Windham & Hunter',point:[42.25,-74.22],locations:[[42.1945,-74.227],[42.2895,-74.2585]],roads:ny,
  forecasts:[['Hunter Mountain','ALY/59,40'],['Windham Mountain','ALY/58,44']],
  stations:[['01350000','Schoharie Creek at Prattsville']],
  reports:[['hunter','Hunter · lifts & trails',hunter+'lift-and-terrain-status.aspx'],['snow','Hunter · snow',hunter+'snow-and-weather-report.aspx'],['windham','Windham · mountain report','https://www.windhammountainclub.com/mountain-report/']],
  notices:[['Catskill trail notices','https://dec.ny.gov/things-to-do/hiking/catskill-backcountry-information']]
 },
 candlewood:{
  name:'Candlewood Lake',point:[41.52,-73.47],roads:['CTroads','https://ctroads.org/'],
  forecasts:[['Candlewood Lake','OKX/46,81']],
  stations:[['01201487','Still River at Brookfield Center']],
  reports:[],
  notices:[['Lake level & launch notices','https://portal.ct.gov/DEEP/Boating/Boat-Launches/Candlewood-Lake-Lattins-Cove-Boat-Launch'],['FirstLight · 888-417-4837','tel:+18884174837'],['Echo Bay temperature probe','https://www.candlewoodlakelife.com/candlewood-lake-water-temperature.html']],
  note:'For lake levels, check FirstLight. Verify the date on the Echo Bay temperature reading.'
 },
 wallenpaupack:{
  name:'Lake Wallenpaupack',point:[41.42,-75.23],roads:['511PA','https://www.511pa.com/'],
  forecasts:[['Lake Wallenpaupack','BGM/94,30']],
  stations:[['01431500','Lackawaxen at Hawley'],['01432055','Lackawaxen near Baoba']],
  reports:[['lake','Lake elevation · Safe Waters','https://safewaters.com/facility/wallenpaupack/']],
  notices:[['Dam operations & releases','https://safewaters.com/facility/wallenpaupack/']]
 }
};
export const forecastURL=grid=>'https://api.weather.gov/gridpoints/'+grid+'/forecast/hourly';
export const alertURL=point=>'https://api.weather.gov/alerts/active?point='+point.join(',');
export const waterURL=stations=>'https://api.waterdata.usgs.gov/ogcapi/v0/collections/latest-continuous/items?f=json&monitoring_location_id='+stations.map(([id])=>'USGS-'+id).join(',')+'&limit=100';
export function recent(at,minutes,now=Date.now()){
  const age=now-Date.parse(at);
  return Number.isFinite(age)&&age>=-300000&&age<=minutes*60000;
}
export function forecast(raw,now=Date.now()){
  const p=raw?.properties;
  if(!recent(p?.updateTime,1440,now))return null;
  const hours=p.periods.filter(h=>Date.parse(h.endTime)>now&&Date.parse(h.startTime)<now+6*3600000)
    .map(h=>({start:h.startTime,end:h.endTime,temp:h.temperature,unit:h.temperatureUnit,wind:h.windSpeed,dir:h.windDirection,summary:h.shortForecast}));
  if(!hours.length||Date.parse(hours[0].start)>now||!hours.every(h=>Number.isFinite(h.temp)&&['F','C'].includes(h.unit)))return null;
  return {at:p.updateTime,hours};
}
export function alerts(raw,now=Date.now()){
  if(!Array.isArray(raw?.features)||!recent(raw.updated,30,now))return null;
  return {at:raw.updated,items:raw.features.map(f=>f.properties).filter(p=>p?.status==='Actual'&&Date.parse(p.expires)>now)
    .map(p=>({name:p.event,title:p.headline||p.event,expires:p.expires}))};
}
export function rivers(raw,stations,now=Date.now()){
  const units={'00060':'ft^3/s','00010':'degC','00065':'ft'};
  return stations.map(([id])=>{
    const values={};
    for(const {properties:p} of raw.features){
      const k=p.parameter_code,v=Number(p.value);
      if(p.monitoring_location_id!=='USGS-'+id||!Object.hasOwn(units,k)||p.unit_of_measure!==units[k]||p.value==null||!String(p.value).trim()||!Number.isFinite(v)||v<=-900||!recent(p.time,180,now))continue;
      if(k==='00010'&&(v< -3||v>50))continue;
      if(!values[k]||Date.parse(values[k].at)<Date.parse(p.time))values[k]={value:v,at:p.time,estimated:p.qualifier?.includes('ESTIMATED')||false};
    }
    return values;
  });
}
