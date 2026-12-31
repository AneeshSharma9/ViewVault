import React from 'react';
import Navbar from '../pages/Navbar';
import MobileBottomNav from './MobileBottomNav';

const Layout = ({ children }) => {
    return (
        <div className="app-layout">
            <Navbar />
            <main className="vv-main">{children}</main>
            <MobileBottomNav />
        </div>
    );
};

export default Layout;
