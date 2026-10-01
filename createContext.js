const fs = require('fs');

let vehiclesStr = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/context/vehicles.js', 'utf8');

// clean up the MatchInfo output from Select-String
let lines = vehiclesStr.split('\n');
let cleanLines = lines.map(l => l.replace(/^>?[ \t]*\d+:/, '').replace(/^>?[ \t]*/, ''));
let cleaned = cleanLines.join('\n');

let start = cleaned.indexOf('vehicles: [');
let end = cleaned.indexOf('activities: [');
let vehiclesArray = cleaned.substring(start, end).trim();
if (vehiclesArray.endsWith(',')) vehiclesArray = vehiclesArray.slice(0, -1);

let contextCode = "use client";
import React, { createContext, useState, useEffect } from 'react';

export const ParkingContext = createContext();

export const ParkingProvider = ({ children }) => {
  const KEY = "smartParkingTelU_v2";
  const [data, setData] = useState({ capacity: 500, vehicles: [], activities: [] });
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const defaultState = {
      capacity: 500,
       + vehiclesArray + ,
      activities: []
    };
    
    const local = localStorage.getItem(KEY);
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (parsed && parsed.vehicles && parsed.vehicles.length >= 50) {
          setData(parsed);
        } else {
          localStorage.setItem(KEY, JSON.stringify(defaultState));
          setData(defaultState);
        }
      } catch(e) {}
    } else {
      localStorage.setItem(KEY, JSON.stringify(defaultState));
      setData(defaultState);
    }
    
    setIsAdmin(sessionStorage.getItem("spAdminAuth") === "1");
    setIsLoaded(true);
  }, []);

  const save = (newData) => {
    setData(newData);
    localStorage.setItem(KEY, JSON.stringify(newData));
  };

  const occ = () => {
    return data.vehicles.filter((v) => v.status === "INSIDE").length;
  };

  const logActivity = (ktm, action, status) => {
    const newActivity = {
      time: new Date().toLocaleTimeString("id-ID"),
      ktm,
      action,
      status,
    };
    const newData = { ...data, activities: [newActivity, ...data.activities] };
    save(newData);
  };

  const findVehicle = (ktmToFind) => {
    return data.vehicles.find((v) => v.ktm.toLowerCase() === ktmToFind.toLowerCase());
  };

  const loginAdmin = (username, password) => {
    if (username === "KORLAP" && password === "ICT") {
      setIsAdmin(true);
      sessionStorage.setItem("spAdminAuth", "1");
      return true;
    }
    return false;
  };

  const logoutAdmin = () => {
    setIsAdmin(false);
    sessionStorage.removeItem("spAdminAuth");
  };

  if (!isLoaded) return null;

  return (
    <ParkingContext.Provider value={{
      data, setData: save, occ, logActivity, findVehicle,
      isAdmin, loginAdmin, logoutAdmin
    }}>
      {children}
    </ParkingContext.Provider>
  );
};
;

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/context/ParkingContext.jsx', contextCode, 'utf8');
console.log('ParkingContext.jsx created successfully.');
