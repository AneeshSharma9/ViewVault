import React, { useState, useEffect } from 'react';

const RatingModal = ({ show, onHide, onSave, itemName, type }) => {
    const [rating, setRating] = useState("");

    // Reset rating when modal is shown
    useEffect(() => {
        if (show) {
            setRating("");
        }
    }, [show]);

    if (!show) return null;

    const title = type === 'tv' ? 'Rate Show' : 'Rate Movie';

    const handleRatingChange = (e) => {
        const val = e.target.value;
        if (val === "") {
            setRating("");
            return;
        }

        // Basic validation
        const num = parseFloat(val);
        if (val.includes("-")) return;
        if (num < 0 || num > 10) return;

        // Limit to 1 decimal place during input
        const parts = val.split('.');
        if (parts.length === 2 && parts[1].length > 1) return;

        setRating(val);
    }

    const handleIncrement = () => {
        let currentVal = parseFloat(rating) || 0;
        if (currentVal < 10) {
            currentVal = Math.min(10, Math.round((currentVal + 0.1) * 10) / 10);
            setRating(currentVal.toString());
        }
    };

    const handleDecrement = () => {
        let currentVal = parseFloat(rating) || 0;
        if (currentVal > 0) {
            currentVal = Math.max(0, Math.round((currentVal - 0.1) * 10) / 10);
            setRating(currentVal.toString());
        }
    };

    const handleConfirm = () => {
        let ratingVal = parseFloat(rating);
        if (isNaN(ratingVal) || ratingVal < 0) ratingVal = 0;
        if (ratingVal > 10) ratingVal = 10;

        // Final rounding
        ratingVal = Math.round(ratingVal * 10) / 10;
        onSave(ratingVal);
    };

    const numericRating = rating === "" ? NaN : parseFloat(rating);

    return (
        <div className="modal fade show d-block vv-modal-backdrop" onClick={onHide}>
            <div className="modal-dialog modal-dialog-centered vv-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content">
                    <div className="vv-modal-head">
                        <h5 className="vv-modal-title">{title}</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
                    </div>
                    <div className="vv-modal-body">
                        <p className="vv-modal-copy">
                            How would you rate <strong>{itemName}</strong>?
                        </p>
                        <div className="vv-field-label">Rating (0–10)</div>
                        <div className="vv-rating-scale mb-3">
                            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => {
                                const isSelected = numericRating === value;
                                return (
                                    <button
                                        key={value}
                                        type="button"
                                        className={`vv-rating-choice${isSelected ? ' vv-rating-choice--selected' : ''}`}
                                        aria-pressed={isSelected}
                                        onClick={() => setRating(value.toString())}
                                    >
                                        {value}
                                    </button>
                                );
                            })}
                        </div>
                        <label htmlFor="rating-exact-input" className="vv-field-label">Exact score</label>
                        <div className="vv-rating-scale">
                            <button
                                type="button"
                                className="vv-btn vv-btn--quiet"
                                onClick={handleDecrement}
                                disabled={!rating || parseFloat(rating) <= 0}
                                aria-label="Decrease rating by 0.1"
                            >
                                −
                            </button>
                            <div className="flex-grow-1">
                                <input
                                    id="rating-exact-input"
                                    type="number"
                                    className="vv-input vv-mono w-100 text-center"
                                    placeholder="0.0"
                                    step="0.1"
                                    min="0"
                                    max="10"
                                    value={rating}
                                    onChange={handleRatingChange}
                                    autoFocus
                                />
                            </div>
                            <button
                                type="button"
                                className="vv-btn vv-btn--quiet"
                                onClick={handleIncrement}
                                disabled={rating && parseFloat(rating) >= 10}
                                aria-label="Increase rating by 0.1"
                            >
                                +
                            </button>
                            <span className="vv-code-note text-nowrap">
                                / 10
                            </span>
                        </div>
                    </div>
                    <div className="vv-modal-foot">
                        <button
                            type="button"
                            className="vv-btn vv-btn--quiet"
                            onClick={onHide}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="vv-btn vv-btn--primary"
                            onClick={handleConfirm}
                        >
                            Save & Mark Watched
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default RatingModal;
