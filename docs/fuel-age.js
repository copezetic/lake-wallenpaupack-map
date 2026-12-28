const fuelWeek = document.querySelector('[data-fuel-week]');
if (fuelWeek && Date.now() - Date.parse(fuelWeek.dataset.fuelWeek+'T12:00:00-05:00') > 10*864e5) {
  fuelWeek.textContent = 'Update overdue. These are the last published regional figures.';
  fuelWeek.className = 'cx';
}
