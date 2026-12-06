
const API_URL = "/api/chat";

// DOM elements
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");

const welcome = document.getElementById("welcome");
const conversation = document.getElementById("conversation");
const messages = document.getElementById("messages");

const results = document.getElementById("results");
const flightResults = document.getElementById("flightResults");
const hotelResults = document.getElementById("hotelResults");
const itineraryResults = document.getElementById("itineraryResults");

const flightCard = document.getElementById("flightCard");
const hotelCard = document.getElementById("hotelCard");
const itineraryCard = document.getElementById("itineraryCard");

const loadingIndicator = document.getElementById("loadingIndicator");
const usageLine = document.getElementById("usageLine");

const newChatBtn = document.getElementById("newChatBtn");
const resetBtn = document.getElementById("resetBtn");
const helpBtn = document.getElementById("helpBtn");
const showSaved = document.getElementById("showSaved");

// PDF elements
const responseActions = document.getElementById("responseActions");
const downloadPdfBtn = document.getElementById("downloadPdfBtn");


// Conversation state
let threadId = null;
let isLoading = false;

// Latest response for PDF generation
let latestAssistantMessage = null;
let latestUserQuery = "";


// Configure Markdown
if (typeof marked !== "undefined") {
    marked.setOptions({
        breaks: true,
        gfm: true
    });
}


// Render Markdown safely
function renderMarkdown(content) {
    if (!content) {
        return "";
    }

    if (typeof marked === "undefined" || typeof DOMPurify === "undefined") {

        const escaped = String(content).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);

        return escaped.replace(/\n/g, "<br>");
    }

    const html = marked.parse(String(content));

    return DOMPurify.sanitize(html);
}


// Add a message to the conversation
function addMessage(content, sender) {

    const messageElement = document.createElement("div");

    messageElement.classList.add("message", sender);

    if (sender === "assistant") {

        messageElement.classList.add("markdown-content");
        messageElement.innerHTML = renderMarkdown(content);

    } else {

        messageElement.textContent = content;

    }

    messages.appendChild(messageElement);

    messageElement.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    return messageElement;
}


// Show or hide loading indicator
function setLoading(loading) {

    isLoading = loading;

    loadingIndicator.classList.toggle("hidden", !loading);

    sendBtn.disabled = loading;
    userInput.disabled = loading;

    sendBtn.innerHTML = loading
        ? "<span>Planning...</span>"
        : "<span>Plan my trip</span><span>➤</span>";
}


// Display backend result sections
function displayResults(data) {

    const sections = [
        {
            value: data.flight_results,
            element: flightResults,
            card: flightCard
        },
        {
            value: data.hotel_results,
            element: hotelResults,
            card: hotelCard
        },
        {
            value: data.itinerary,
            element: itineraryResults,
            card: itineraryCard
        }
    ];

    let hasResults = false;

    sections.forEach(section => {

        if (
            section.value &&
            String(section.value).trim()
        ) {

            section.element.innerHTML = renderMarkdown(section.value);

            section.card.classList.remove("hidden");

            hasResults = true;

        } else {

            section.element.innerHTML = "";
            section.card.classList.add("hidden");

        }

    });

    results.classList.toggle("hidden", !hasResults);
}


// Show error message
function showError(message) {

    addMessage(
        `### Something went wrong\n\n${message}`,
        "assistant"
    );

}


// Send request to FastAPI
async function sendMessage(userQuery) {

    if (isLoading || !userQuery.trim()) {
        return;
    }

    // Switch from welcome screen to conversation
    welcome.classList.add("hidden");
    conversation.classList.remove("hidden");

    // Display user message
    addMessage(userQuery, "user");

    userInput.value = "";
    userInput.style.height = "auto";

    // Hide previous results and PDF download while processing
    results.classList.add("hidden");
    responseActions.classList.add("hidden");

    setLoading(true);

    try {

        const response = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                user_query: userQuery,
                thread_id: threadId
            })

        });

        const data = await response.json();

        if (!response.ok) {

            const errorMessage =
                data.detail || "Unable to process your travel request.";

            throw new Error(errorMessage);

        }

        // Preserve conversation thread
        if (data.thread_id) {
            threadId = data.thread_id;
        }

        // Read the answer returned by your backend
        const answer =
            data.answer ||
            data.final_answer ||
            data.response ||
            "Your travel plan has been generated.";

        // Render formatted Markdown response
        latestAssistantMessage = addMessage(answer, "assistant");

        // Store latest query for PDF
        latestUserQuery = userQuery;

        // Display PDF download button
        responseActions.classList.remove("hidden");

        // Display separate flight, hotel and itinerary results
        displayResults(data);

        // Display LLM usage
        if (data.llm_calls !== undefined) {

            usageLine.textContent =
                `✦ ${data.llm_calls} AI calls used`;

        }

    } catch (error) {

        console.error("TripMate API error:", error);

        showError(
            error.message ||
            "Unable to connect to TripMate AI. Please try again."
        );

    } finally {

        setLoading(false);
        userInput.focus();

    }

}


// ==========================================
// PDF DOWNLOAD FEATURE
// ==========================================


// Generate and download the latest trip response
async function downloadResponsePdf() {
    if (!latestAssistantMessage) {
        return;
    }

    if (typeof html2pdf === "undefined") {
        usageLine.textContent = "PDF library unavailable. Please refresh the page.";
        return;
    }

    downloadPdfBtn.disabled = true;
    downloadPdfBtn.innerHTML = "<span>⏳</span> Generating PDF...";

    // Create temporary PDF container
    const pdfContainer = document.createElement("div");
    pdfContainer.className = "pdf-export markdown-content";

    // PDF header
    const header = document.createElement("div");
    header.className = "pdf-header";

    const title = document.createElement("h1");
    title.textContent = "TripMate AI";

    const subtitle = document.createElement("p");
    subtitle.textContent = "Your Personal Travel Plan";

    const date = document.createElement("p");
    date.textContent =
        "Generated on: " +
        new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    header.append(title, subtitle, date);
    pdfContainer.appendChild(header);

    // Original user query
    if (latestUserQuery) {
        const querySection = document.createElement("div");
        querySection.className = "pdf-query";

        const queryTitle = document.createElement("strong");
        queryTitle.textContent = "Your Travel Request";

        const queryText = document.createElement("p");
        queryText.textContent = latestUserQuery;

        querySection.append(queryTitle, queryText);
        pdfContainer.appendChild(querySection);
    }

    // Clone the assistant's formatted response
    const bodySection = document.createElement("div");
    bodySection.className = "pdf-body";
    bodySection.innerHTML = latestAssistantMessage.innerHTML;
    pdfContainer.appendChild(bodySection);

    // PDF options locked to A4 portrait dimensions
        // Ensure html2canvas captures from the exact top-left corner of pdfContainer
    pdfContainer.style.position = "relative";
    pdfContainer.style.left = "0";
    pdfContainer.style.top = "0";

    const opt = {
        margin: [10, 10, 10, 10], // [top, left, bottom, right] in mm
        filename: "TripMate-Itinerary.pdf",
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
            scale: 2,
            useCORS: true,
            x: 0,
            y: 0,
            scrollX: 0,
            scrollY: 0,
            width: 680,       // Exact width of .pdf-export
            windowWidth: 680  // Eliminates any horizontal centering offset
        },
        jsPDF: {
            unit: "mm",
            format: "a4",
            orientation: "portrait"
        },
        pagebreak: {
            mode: ["avoid-all", "css", "legacy"],
            avoid: ["tr", "li", "p", "blockquote", "pre", "h2", "h3", ".pdf-header", ".pdf-query"]
        }

    };


    try {
        await html2pdf().set(opt).from(pdfContainer).save();
    } catch (err) {
        console.error("PDF generation failed:", err);
        usageLine.textContent = "Failed to generate PDF. Please try again.";
    } finally {
        downloadPdfBtn.disabled = false;
        downloadPdfBtn.innerHTML = "<span>↓</span> Download trip as PDF";
    }
}




// PDF download button event
downloadPdfBtn.addEventListener(
    "click",
    downloadResponsePdf
);


// ==========================================
// FORM SUBMISSION
// ==========================================


chatForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const query = userInput.value.trim();

    if (!query) {
        return;
    }

    await sendMessage(query);

});


// Automatically resize textarea
userInput.addEventListener("input", () => {

    userInput.style.height = "auto";

    userInput.style.height =
        Math.min(userInput.scrollHeight, 180) + "px";

});


// Enter to send, Shift + Enter for a new line
userInput.addEventListener("keydown", (event) => {

    if (event.key === "Enter" && !event.shiftKey) {

        event.preventDefault();

        chatForm.requestSubmit();

    }

});


// Inspiration cards
document.querySelectorAll(".inspiration-card").forEach(card => {

    card.addEventListener("click", () => {

        const prompt = card.dataset.prompt;

        if (prompt) {

            userInput.value = prompt;

            chatForm.requestSubmit();

        }

    });

});


// ==========================================
// START A NEW TRIP
// ==========================================


function startNewTrip() {

    threadId = null;

    // Clear PDF response data
    latestAssistantMessage = null;
    latestUserQuery = "";

    responseActions.classList.add("hidden");


    // Clear conversation
    messages.innerHTML = "";

    // Clear result sections
    flightResults.innerHTML = "";
    hotelResults.innerHTML = "";
    itineraryResults.innerHTML = "";

    flightCard.classList.add("hidden");
    hotelCard.classList.add("hidden");
    itineraryCard.classList.add("hidden");

    results.classList.add("hidden");

    conversation.classList.add("hidden");

    welcome.classList.remove("hidden");


    // Clear usage information
    usageLine.textContent = "";


    // Reset input
    userInput.value = "";
    userInput.disabled = false;


    setLoading(false);

    userInput.focus();


    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


// New trip button
newChatBtn.addEventListener("click", startNewTrip);


// Optional saved inspiration button
showSaved.addEventListener("click", () => {

    usageLine.textContent =
        "Saved inspiration feature is coming soon!";

});


// Optional reset button
if (resetBtn) {

    resetBtn.addEventListener("click", startNewTrip);

}


// Optional help button
if (helpBtn) {

    helpBtn.addEventListener("click", () => {

        alert(
            "Describe your destination, travel dates, budget and preferences. TripMate AI will help plan your trip!"
        );

    });

}
