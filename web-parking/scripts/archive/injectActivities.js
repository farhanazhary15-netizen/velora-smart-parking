const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/context/ParkingContext.jsx', 'utf8');

const mockActivities = "activities: [" +
"      { time: '13:48:35', ktm: 'ICT03', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:48:29', ktm: 'ICT02', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:47:12', ktm: 'ICT10', action: 'TAP OUT', status: 'SUCCESS' }," +
"      { time: '13:46:05', ktm: 'ICT05', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:45:55', ktm: 'ICT12', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:45:30', ktm: 'UNKNOWN', action: 'TAP IN', status: 'FAILED' }," +
"      { time: '13:42:10', ktm: 'ICT08', action: 'TAP OUT', status: 'SUCCESS' }," +
"      { time: '13:40:05', ktm: 'ICT15', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:38:50', ktm: 'ICT01', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:35:20', ktm: 'ICT22', action: 'TAP OUT', status: 'SUCCESS' }," +
"      { time: '13:34:11', ktm: 'ICT25', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:30:05', ktm: 'ICT30', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:28:44', ktm: 'ICT45', action: 'TAP OUT', status: 'SUCCESS' }," +
"      { time: '13:25:30', ktm: 'ICT19', action: 'TAP IN', status: 'SUCCESS' }," +
"      { time: '13:22:15', ktm: 'ICT11', action: 'TAP IN', status: 'SUCCESS' }" +
"    ]";

content = content.replace(/activities:\s*\[\]/g, mockActivities);

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/context/ParkingContext.jsx', content, 'utf8');
