const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const formSubmitRegex = /setItems\(\[newItem, \.\.\.items\]\);\s*setName\(''\);\s*setProtein\(''\);\s*setFat\(''\);\s*setCarbs\(''\);\s*setCalories\(''\);/;

const formSubmitReplacement = `setItems([newItem, ...items]);
    setName('');
    setProtein('');
    setFat('');
    setCarbs('');
    setCalories('');
    localStorage.removeItem('pfc_draft_name');
    localStorage.removeItem('pfc_draft_protein');
    localStorage.removeItem('pfc_draft_fat');
    localStorage.removeItem('pfc_draft_carbs');
    localStorage.removeItem('pfc_draft_calories');`;

if (formSubmitRegex.test(code)) {
    code = code.replace(formSubmitRegex, formSubmitReplacement);
    fs.writeFileSync('src/App.tsx', code);
    console.log('Patched submit successfully.');
} else {
    console.log('Regex did not match!');
}
