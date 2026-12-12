// @ts-check


/**
 * @param {DocumentFragment} card
 * @param {string} selector
 * @param {string} text
 */
function set_text(card, selector, text) {
    const element = card.querySelector(selector);

    if (element) {
        element.textContent = text
    }
}

/**
 * @param {string} file_path
 * @param {string} list_id
 */
async function load_list(file_path, list_id) {
    const response = await fetch(file_path);
    const entries = await response.json();

    const template = document.getElementById("entry");
    const list = document.getElementById(list_id);
    
    if (!(template instanceof HTMLTemplateElement) || list == null) {
        console.log("template or list not found")

        return;
    }

    for (const item of entries) {
        const card = /** @type {DocumentFragment} */ (template.content.cloneNode(true));

        set_text(card, ".when", item.when);
        set_text(card, ".title", item.title);
        set_text(card, ".detail", item.detail);
        set_text(card, ".note", item.note);

        const links = card.querySelector(".links");

        if (links === null) {
            console.log("links is null");

            return;
        }

        for (const link of item.links) {
            const anchor = document.createElement("a");

            anchor.textContent = link.text;
            anchor.href = link.url;
            anchor.target = "_blank";
            anchor.rel = "noopener";
        
            links.append(anchor);
        }

        list.append(card);
    }
}

(() => {
    load_list("data/software.json", "software_list");
    load_list("data/publications.json", "publications_list");
    load_list("data/presentations.json", "presentations_list");
    load_list("data/honors.json", "honors_list")
})();