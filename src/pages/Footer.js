import React from "react";
import { FaGithub, FaLinkedin } from 'react-icons/fa';

const Footer = () => {
    return (
        <footer className="vv-footer">
            <div className="vv-footer-inner">
                <span>ViewVault · Movie and TV watch archive · Made by Aneesh Sharma</span>
                <div>
                    <a href="https://github.com/AneeshSharma9" target="_blank" rel="noopener noreferrer" aria-label="GitHub">
                        <FaGithub />
                    </a>
                    <a href="https://www.linkedin.com/in/aneeshsharma9" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
                        <FaLinkedin />
                    </a>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
