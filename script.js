const currently_on = document.querySelector(".user_on");

function showElementName(event) {
    const element = event.target;
    let elementName = element.tagName.toLowerCase();
    if (element.id) {
        elementName += `#${element.id}`;
    } else if (element.className) {
        elementName += `.${element.className.split(' ').join('.')}`;
    }
    currently_on.textContent = elementName;
}

document.addEventListener("mouseover", showElementName);

const footerText = document.getElementById("footer-text");

footerText.textContent = `© ${new Date().getFullYear()} riqoto.me`;

const bookmarkList = document.getElementById("bookmark-list");
const bookmarkPages = document.getElementById("bookmark-pages");
const bookmarkStatus = document.getElementById("bookmark-status");
const bookmarksPerPage = 5;
const maxTitleLength = 128;
let bookmarks = [];
let currentPage = 1;

function parseBookmarks(source) {
    const content = source
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith("#"))
        .join("\n")
        .trim();
    if (!content) {
        return [];
    }
    if (!content.endsWith(";")) {
        throw new Error("The final links.txt record must end with a semicolon.");
    }

    return content.slice(0, -1).split(";").map((record) =>
        record.trim().split("|").map((field) => field.trim().replace(/\s+/g, " "))
    ).map((fields, index) => {
        if (fields.length !== 4 || !fields[0] || !fields[1] || !fields[3]) {
            throw new Error(`Invalid links.txt format in record ${index + 1}.`);
        }

        let url;
        try {
            url = new URL(fields[1]);
        } catch {
            throw new Error(`Invalid URL in links.txt record ${index + 1}.`);
        }

        if (!["http:", "https:"].includes(url.protocol)) {
            throw new Error(`Only HTTP and HTTPS links are supported (record ${index + 1}).`);
        }

        const dateMatch = fields[3].match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/);
        if (!dateMatch) {
            throw new Error(`Invalid added date in links.txt record ${index + 1}.`);
        }

        const [, day, month, year, hour, minute, second] = dateMatch;
        const dateParts = [year, month, day, hour, minute, second].map(Number);
        const date = new Date(Date.UTC(
            dateParts[0],
            dateParts[1] - 1,
            dateParts[2],
            dateParts[3],
            dateParts[4],
            dateParts[5]
        ));
        if (
            dateParts[0] < 1000 ||
            date.getUTCFullYear() !== dateParts[0] ||
            date.getUTCMonth() !== dateParts[1] - 1 ||
            date.getUTCDate() !== dateParts[2] ||
            date.getUTCHours() !== dateParts[3] ||
            date.getUTCMinutes() !== dateParts[4] ||
            date.getUTCSeconds() !== dateParts[5]
        ) {
            throw new Error(`Invalid added date in links.txt record ${index + 1}.`);
        }

        return {
            title: fields[0],
            url: url.href,
            description: fields[2],
            addedAt: fields[3],
            datetime: `${year}-${month}-${day}T${hour}:${minute}:${second}`,
        };
    });
}

function createBookmarkItem(bookmark, index) {
    const item = document.createElement("li");
    item.className = "bookmark-item";
    item.id = `bookmark-item-${index + 1}`;

    const details = document.createElement("div");
    details.className = "bookmark-details";

    const title = document.createElement("small");
    title.className = "bookmark-title";
    const link = document.createElement("a");
    link.className = "link_btn bookmark-link";
    link.href = bookmark.url;
    link.dataset.tooltip = bookmark.title;
    const linkLabel = document.createElement("span");
    linkLabel.className = "bookmark-link-label";
    linkLabel.textContent = bookmark.title.length > maxTitleLength
        ? `${bookmark.title.slice(0, maxTitleLength - 1)}…`
        : bookmark.title;
    link.append(linkLabel);
    link.setAttribute("aria-label", bookmark.title);
    link.id = `bookmark-link-${index + 1}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    title.append(link);
    
    details.append(title);

    if (bookmark.description) {
        const description = document.createElement("small");
        description.className = "bookmark-description";
        description.textContent = bookmark.description;
        details.append(description);
    }

    const addedAt = document.createElement("time");
    addedAt.className = "bookmark-date";
    addedAt.dateTime = bookmark.datetime;
    addedAt.textContent = bookmark.addedAt;

    item.append(details, addedAt);
    return item;
}

function renderBookmarks() {
    const pageCount = Math.ceil(bookmarks.length / bookmarksPerPage);
    currentPage = pageCount ? Math.min(Math.max(currentPage, 1), pageCount) : 0;
    const firstBookmarkIndex = (currentPage - 1) * bookmarksPerPage;
    const pageBookmarks = bookmarks.slice(firstBookmarkIndex, firstBookmarkIndex + bookmarksPerPage);
    const items = pageBookmarks.map((bookmark, index) =>
        createBookmarkItem(bookmark, firstBookmarkIndex + index)
    );

    bookmarkList.replaceChildren(...items);
    bookmarkList.setAttribute("aria-busy", "false");
    bookmarkStatus.textContent = bookmarks.length ? "" : "No bookmarks found.";

    const pageItems = Array.from({ length: pageCount }, (_, index) => {
        const pageNumber = index + 1;
        const pageButton = document.createElement("button");
        pageButton.className = "pagination-page";
        pageButton.type = "button";
        pageButton.textContent = String(pageNumber);
        pageButton.setAttribute("aria-label", `Page ${pageNumber}`);
        if (pageNumber === currentPage) {
            pageButton.setAttribute("aria-current", "page");
        }
        pageButton.addEventListener("click", () => {
            currentPage = pageNumber;
            renderBookmarks();
        });
        const pageItem = document.createElement("li");
        pageItem.append(pageButton);
        return pageItem;
    });
    bookmarkPages.replaceChildren(...pageItems);
}

async function loadBookmarks() {
    try {
        const response = await fetch("./links.txt");
        if (!response.ok) {
            throw new Error(`Could not load links.txt (${response.status} ${response.statusText}).`);
        }

        bookmarks = parseBookmarks(await response.text())
            .sort((first, second) => second.datetime.localeCompare(first.datetime));
        renderBookmarks();
    } catch (error) {
        console.error("Could not load bookmarks:", error);
        bookmarkList.setAttribute("aria-busy", "false");
        bookmarkStatus.textContent = error instanceof Error
            ? error.message
            : "Could not load bookmarks.";
    }
}

loadBookmarks();
