import 'bootstrap/dist/css/bootstrap.min.css';
import "bootstrap/dist/js/bootstrap";
import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

//Need this

import { ThemeProvider } from './context/ThemeContext';

import { BrowserRouter, Routes, Route } from "react-router-dom";
import Movies from "./pages/Movies";
import Tvshows from "./pages/Tvshows";
import SearchMovie from './pages/SearchMovie';
import RecommendedMovies from './pages/RecommendedMovies';
import RecommendedShows from './pages/RecommendedShows';
import SearchTV from './pages/SearchTV';
import MovieNyte from './pages/MovieNyte';
import VaultRecommendations from './pages/VaultRecommendations';
import Vaults from './pages/Vaults';
import Layout from './components/Layout';
import { Outlet } from 'react-router-dom';

const AppLayout = () => (
  <Layout>
    <Outlet />
  </Layout>
);

export default function All() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<App />} />
            <Route path="tvshows" element={<Tvshows />} />
            <Route path="searchtv" element={<SearchTV />} />
            <Route path="recommendedshows" element={<RecommendedShows />} />
            <Route path="movies" element={<Movies />} />
            <Route path="searchmovie" element={<SearchMovie />} />
            <Route path="recommendedmovies" element={<RecommendedMovies />} />
            <Route path="movienyte" element={<MovieNyte />} />
            <Route path="vaultrecommendations" element={<VaultRecommendations />} />
            <Route path="vaults" element={<Vaults />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<All />);
// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();