const quizElement = document.getElementById("quiz");

if (quizElement) {
    const category = quizElement.dataset.category;
    const questionArea = document.getElementById("question-area");
    const optionsArea = document.getElementById("options-area");
    const hintArea = document.getElementById("hint-area");
    const feedbackArea = document.getElementById("feedback-area");
    const controlsArea = document.getElementById("controls-area");
    const correctCountElement = document.getElementById("correct-count");
    const totalCountElement = document.getElementById("total-count");
    const progressBarFill = document.getElementById("progress-bar-fill");
    const resultsElement = document.getElementById("results");
    const navArea = document.getElementById("nav-area");

    let questions = [];
    let states = [];
    let currentIndex = 0;
    const optionLabels = ["A", "B", "C", "D", "E", "F"];

    fetch(`/api/questions/${encodeURIComponent(category)}`)
        .then((response) => response.json())
        .then((data) => {
            if (!data.questions || data.questions.length === 0) {
                showMessage("No questions found.");
                return;
            }

            questions = data.questions.map((question) => {
                const options = Array.isArray(question.options) ? question.options : [];
                return {
                    ...question,
                    options: shuffleOptions(options.map((option) => ({
                        text: option.text,
                        isCorrect: normalizeIsCorrect(option.isCorrect)
                    }))).map((option, index) => ({
                        ...option,
                        label: getOptionLabel(index)
                    }))
                };
            });

            states = new Array(questions.length).fill(null);
            totalCountElement.textContent = questions.length;
            renderNavigation();
            updateProgress();
            renderQuestion(0);
        })
        .catch(() => {
            showMessage("Failed to load questions.");
        });

    function renderQuestion(index) {
        if (index >= questions.length) {
            showResults();
            return;
        }

        currentIndex = index;
        const question = questions[index];
        const state = states[index] || createState(question);
        states[index] = state;
        if (!state.correctLabel) {
            updateCorrectState(state, question);
        }

        questionArea.innerHTML = "";
        optionsArea.innerHTML = "";
        if (hintArea) {
            hintArea.innerHTML = "";
        }
        feedbackArea.innerHTML = "";
        controlsArea.innerHTML = "";

        const numberElement = document.createElement("div");
        numberElement.className = "question-number";
        numberElement.textContent = `Question ${index + 1} of ${questions.length}`;

        const textElement = document.createElement("div");
        textElement.className = "question-text";
        textElement.textContent = question.text || "";

        questionArea.appendChild(numberElement);
        questionArea.appendChild(textElement);

        question.options.forEach((option, optionIndex) => {
            const label = option.label || getOptionLabel(optionIndex);
            const button = document.createElement("button");
            button.type = "button";
            button.className = "option-button";
            button.dataset.label = label;

            const labelSpan = document.createElement("span");
            labelSpan.className = "option-label";
            labelSpan.textContent = `${label}.`;

            const textSpan = document.createElement("span");
            textSpan.className = "option-text";
            textSpan.textContent = option.text;

            button.append(labelSpan, textSpan);
            button.dataset.isCorrect = option.isCorrect ? "true" : "false";
            button.addEventListener("click", () => handleOptionClick(option, button));
            optionsArea.appendChild(button);
        });

        if (hintArea) {
            renderHint(state);
        }

        if (state.wasAnswered) {
            feedbackArea.textContent = isAnswerCorrect(state) ? "Correct" : "Incorrect";
        }

        if (state.wasAnswered && state.selectedLabel) {
            const selectedButton = optionsArea.querySelector(`button[data-label="${state.selectedLabel}"]`);
            if (selectedButton) {
                selectedButton.classList.add("option-selected");
            }
        }

        updateControls(state);
        updateNavigation();
    }

    function handleOptionClick(option, button) {
        const state = states[currentIndex] || createState(questions[currentIndex]);
        state.wasAnswered = true;
        state.selectedText = option.text;
        state.selectedLabel = option.label;
        state.selectedIsCorrect = option.isCorrect;
        states[currentIndex] = state;

        markSelected(button);
        if (feedbackArea) {
            feedbackArea.textContent = isAnswerCorrect(state) ? "Правильно" : "Неправильно";
        }
        updateProgress();
        updateNavigation();
        updateControls(state);
    }

    function markSelected(button) {
        const buttons = optionsArea.querySelectorAll("button");
        buttons.forEach((btn) => {
            btn.classList.remove("option-selected");
        });
        button.classList.add("option-selected");
    }

    function updateControls(state) {
        controlsArea.innerHTML = "";

        if (currentIndex > 0) {
            const prevButton = document.createElement("button");
            prevButton.type = "button";
            prevButton.className = "secondary-button";
            prevButton.textContent = "Previous";
            prevButton.addEventListener("click", () => renderQuestion(currentIndex - 1));
            controlsArea.appendChild(prevButton);
        }

        const nextButton = document.createElement("button");
        nextButton.type = "button";
        nextButton.className = "primary-button next-button";
        nextButton.textContent = currentIndex === questions.length - 1 ? "Finish" : "Next";
        nextButton.addEventListener("click", () => renderQuestion(currentIndex + 1));
        controlsArea.appendChild(nextButton);
    }

    function showResults() {
        quizElement.classList.add("hidden");
        resultsElement.classList.remove("hidden");
        resultsElement.innerHTML = "";

        const title = document.createElement("h2");
        title.textContent = "Results";
        resultsElement.appendChild(title);

        const summary = document.createElement("div");
        summary.className = "result-summary";
        resultsElement.appendChild(summary);

        let correctTotal = 0;

        questions.forEach((question, index) => {
            const state = states[index] || createState(question);
            const isAnswered = state.wasAnswered;
            const isCorrect = isAnswered && isAnswerCorrect(state);
            if (isCorrect) {
                correctTotal += 1;
            }
            const card = document.createElement("div");
            card.className = "result-card";
            if (isCorrect) {
                card.classList.add("correct");
            } else if (isAnswered) {
                card.classList.add("wrong");
            }

            const questionText = document.createElement("div");
            questionText.textContent = question.text || "";
            card.appendChild(questionText);

            const status = document.createElement("div");
            status.className = "result-status";
            if (!isAnswered) {
                status.textContent = "Unanswered";
            } else {
                status.textContent = isCorrect ? "Correct" : "Incorrect";
            }
            card.appendChild(status);

            const correctAnswer = document.createElement("div");
            correctAnswer.textContent = `Correct answer: ${state.correctDisplay || state.correctText}`;
            card.appendChild(correctAnswer);

            if (state.explanation) {
                const explanation = document.createElement("div");
                explanation.className = "explanation";
                explanation.textContent = state.explanation;
                card.appendChild(explanation);
            }

            resultsElement.appendChild(card);
        });

        summary.textContent = `Correct: ${correctTotal} of ${questions.length}`;
    }

    function updateProgress() {
        const correctCount = states.filter((state) => state && state.wasAnswered && isAnswerCorrect(state)).length;
        correctCountElement.textContent = correctCount;
        totalCountElement.textContent = questions.length;
        const percent = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
        progressBarFill.style.width = `${percent}%`;
    }

    function createState(question) {
        const state = {
            wasAnswered: false,
            selectedText: "",
            selectedLabel: "",
            selectedIsCorrect: false,
            correctText: "",
            correctDisplay: "",
            correctLabel: "",
            hintRevealed: false,
            explanation: question.explanation || ""
        };

        updateCorrectState(state, question);
        return state;
    }

    function renderNavigation() {
        if (!navArea) {
            return;
        }

        navArea.innerHTML = "";
        questions.forEach((question, index) => {
            const cell = document.createElement("button");
            cell.type = "button";
            cell.className = "nav-cell";
            cell.textContent = String(index + 1);
            cell.addEventListener("click", () => renderQuestion(index));
            navArea.appendChild(cell);
        });

        updateNavigation();
    }

    function updateNavigation() {
        if (!navArea) {
            return;
        }

        const cells = navArea.querySelectorAll(".nav-cell");
        cells.forEach((cell, index) => {
            const state = states[index];
            cell.classList.toggle("active", index === currentIndex);
            cell.classList.toggle("answered", Boolean(state && state.wasAnswered));
        });
    }

    function shuffleOptions(options) {
        const shuffled = [...options];
        for (let i = shuffled.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    function getOptionLabel(index) {
        if (optionLabels[index]) {
            return optionLabels[index];
        }
        return String.fromCharCode(65 + index);
    }

    function normalizeIsCorrect(value) {
        if (typeof value === "boolean") {
            return value;
        }
        if (typeof value === "number") {
            return value === 1;
        }
        if (typeof value === "string") {
            return value.trim().toLowerCase() === "true";
        }
        return Boolean(value);
    }

    function updateCorrectState(state, question) {
        const correctIndex = question.options.findIndex((option) => option.isCorrect);
        const correctOption = correctIndex >= 0 ? question.options[correctIndex] : null;
        state.correctText = correctOption ? correctOption.text : "";
        state.correctLabel = correctOption && correctOption.label ? correctOption.label : (correctIndex >= 0 ? getOptionLabel(correctIndex) : "");
        state.correctDisplay = state.correctLabel ? `${state.correctLabel}. ${state.correctText}` : state.correctText;
    }

    function isAnswerCorrect(state) {
        if (state.selectedIsCorrect) {
            return true;
        }
        if (!state.selectedLabel || !state.correctLabel) {
            return false;
        }
        return state.selectedLabel === state.correctLabel;
    }

    function renderHint(state) {
        if (!hintArea) {
            return;
        }

        hintArea.classList.toggle("revealed", state.hintRevealed);
        hintArea.textContent = state.hintRevealed
            ? `Correct answer: ${state.correctDisplay || state.correctText || "—"}`
            : "Hint (click to show)";

        hintArea.onclick = () => {
            if (!state.hintRevealed) {
                state.hintRevealed = true;
                renderHint(state);
            }
        };
    }

    function showMessage(message) {
        questionArea.textContent = message;
        optionsArea.innerHTML = "";
        feedbackArea.innerHTML = "";
        controlsArea.innerHTML = "";
        if (hintArea) {
            hintArea.innerHTML = "";
        }
        if (navArea) {
            navArea.innerHTML = "";
        }
    }
}
