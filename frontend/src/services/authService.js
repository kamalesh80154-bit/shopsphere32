import { ecommerceApi } from './api';

const authService = {
  async register(data) {
    const response = await ecommerceApi.auth.register(data);
    return response.data;
  },

  async login(data) {
    const response = await ecommerceApi.auth.login(data);
    return response.data;
  },

  async logout() {
    const response = await ecommerceApi.auth.logout();
    return response.data;
  },

  async getProfile() {
    const response = await ecommerceApi.auth.me();
    return response.data;
  },

  async updateProfile(data) {
    const response = await ecommerceApi.auth.updateMe(data);
    return response.data;
  },

  hasSession() {
    return Boolean(localStorage.getItem('shopsphere_session'));
  },
};

export default authService;
