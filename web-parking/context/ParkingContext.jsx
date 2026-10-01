"use client";
import React, { createContext, useState, useEffect } from 'react';
import { defaultVehicles } from './vehicles';

export const ParkingContext = createContext();

export const ParkingProvider = ({ children }) => {
  const KEY = "smartParkingTelU_v2";
  const [data, setData] = useState({ capacity: 500, vehicles: [], activities: [      { time: '13:48:35', ktm: 'ICT03', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:48:29', ktm: 'ICT02', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:47:12', ktm: 'ICT10', action: 'TAP OUT', status: 'SUCCESS' },      { time: '13:46:05', ktm: 'ICT05', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:45:55', ktm: 'ICT12', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:45:30', ktm: 'UNKNOWN', action: 'TAP IN', status: 'FAILED' },      { time: '13:42:10', ktm: 'ICT08', action: 'TAP OUT', status: 'SUCCESS' },      { time: '13:40:05', ktm: 'ICT15', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:38:50', ktm: 'ICT01', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:35:20', ktm: 'ICT22', action: 'TAP OUT', status: 'SUCCESS' },      { time: '13:34:11', ktm: 'ICT25', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:30:05', ktm: 'ICT30', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:28:44', ktm: 'ICT45', action: 'TAP OUT', status: 'SUCCESS' },      { time: '13:25:30', ktm: 'ICT19', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:22:15', ktm: 'ICT11', action: 'TAP IN', status: 'SUCCESS' }    ] });
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const defaultState = {
      capacity: 500,
      vehicles: defaultVehicles.vehicles,
      activities: [      { time: '13:48:35', ktm: 'ICT03', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:48:29', ktm: 'ICT02', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:47:12', ktm: 'ICT10', action: 'TAP OUT', status: 'SUCCESS' },      { time: '13:46:05', ktm: 'ICT05', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:45:55', ktm: 'ICT12', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:45:30', ktm: 'UNKNOWN', action: 'TAP IN', status: 'FAILED' },      { time: '13:42:10', ktm: 'ICT08', action: 'TAP OUT', status: 'SUCCESS' },      { time: '13:40:05', ktm: 'ICT15', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:38:50', ktm: 'ICT01', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:35:20', ktm: 'ICT22', action: 'TAP OUT', status: 'SUCCESS' },      { time: '13:34:11', ktm: 'ICT25', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:30:05', ktm: 'ICT30', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:28:44', ktm: 'ICT45', action: 'TAP OUT', status: 'SUCCESS' },      { time: '13:25:30', ktm: 'ICT19', action: 'TAP IN', status: 'SUCCESS' },      { time: '13:22:15', ktm: 'ICT11', action: 'TAP IN', status: 'SUCCESS' }    ]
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
