export const formatRupees = (paise) => {
  const rupees = (paise / 100).toFixed(2);
  return `₹${rupees}`;
};
