const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const regex = /const \[name, setName\] = useState\(''\);\s*const \[protein, setProtein\] = useState\(''\);\s*const \[fat, setFat\] = useState\(''\);\s*const \[carbs, setCarbs\] = useState\(''\);\s*const \[calories, setCalories\] = useState\(''\);/;

const replacement = `const [name, setName] = useState(() => localStorage.getItem('pfc_draft_name') || '');
  const [protein, setProtein] = useState(() => localStorage.getItem('pfc_draft_protein') || '');
  const [fat, setFat] = useState(() => localStorage.getItem('pfc_draft_fat') || '');
  const [carbs, setCarbs] = useState(() => localStorage.getItem('pfc_draft_carbs') || '');
  const [calories, setCalories] = useState(() => localStorage.getItem('pfc_draft_calories') || '');

  useEffect(() => {
    localStorage.setItem('pfc_draft_name', name);
    localStorage.setItem('pfc_draft_protein', protein);
    localStorage.setItem('pfc_draft_fat', fat);
    localStorage.setItem('pfc_draft_carbs', carbs);
    localStorage.setItem('pfc_draft_calories', calories);
  }, [name, protein, fat, carbs, calories]);`;

code = code.replace(regex, replacement);

// We should also make sure to clear the draft when the form is submitted.
const formSubmitRegex = /setItems\(\[\.\.\.items, newItem\]\);\s*setName\(''\);\s*setProtein\(''\);\s*setFat\(''\);\s*setCarbs\(''\);\s*setCalories\(''\);/;

const formSubmitReplacement = `setItems([...items, newItem]);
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

code = code.replace(formSubmitRegex, formSubmitReplacement);

fs.writeFileSync('src/App.tsx', code);
console.log('Patched successfully.');
