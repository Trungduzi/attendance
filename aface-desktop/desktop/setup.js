const input = document.querySelector("input");
window.aface.server().then((value) => {
  input.value = value;
  input.select();
});
document.querySelector("form").onsubmit = async (event) => {
  event.preventDefault();
  try {
    await window.aface.server(input.value.trim());
  } catch {
    document.querySelector("output").textContent =
      "Không lưu được địa chỉ. Kiểm tra tên miền, giao thức và cổng.";
  }
};
