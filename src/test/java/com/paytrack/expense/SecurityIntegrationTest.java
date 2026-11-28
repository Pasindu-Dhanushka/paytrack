
package com.paytrack.expense;

import com.paytrack.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;

@WebMvcTest(
    controllers = ExpenseController.class,
    properties = "PAYTRACK_APP_PASSWORD=test-only-password"
)
@Import(SecurityConfig.class)
class SecurityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ExpenseService expenseService;

    @Test
    void getWithoutPasswordReturns401() throws Exception {
        mockMvc.perform(get("/api/expenses"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getWithWrongPasswordReturns401() throws Exception {
        mockMvc.perform(get("/api/expenses")
                .with(httpBasic("admin", "wrong-password")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getWithCorrectPasswordReturns200() throws Exception {
        mockMvc.perform(get("/api/expenses")
                .with(httpBasic("admin", "test-only-password")))
                .andExpect(status().isOk());
    }

    @Test
    void postWithoutPasswordReturns401() throws Exception {
        mockMvc.perform(post("/api/expenses")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Taxi",
                      "amount": 1000,
                      "category": "TRAVEL"
                    }
                    """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void patchWithoutPasswordReturns401() throws Exception {
        mockMvc.perform(patch("/api/expenses/1/approve"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(patch("/api/expenses/1/reject"))
                .andExpect(status().isUnauthorized());
    }
}
