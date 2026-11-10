package com.umc.study;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.umc.study.entity.Book;
import com.umc.study.entity.Category;
import com.umc.study.repository.BookRepository;
import com.umc.study.repository.CategoryRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class BookApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private BookRepository bookRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Test
    void getBooksReturnsNewestFirstWithCategoryName() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        Book saved = bookRepository.save(new Book(category, "Newest JPA book", null));

        mockMvc.perform(get("/books"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].bookId").value(saved.getBookId()))
                .andExpect(jsonPath("$[0].title").value("Newest JPA book"))
                .andExpect(jsonPath("$[0].categoryName").value(category.getName()))
                .andExpect(jsonPath("$[0].isAvailable").value(true))
                .andExpect(jsonPath("$[0].category").doesNotExist());
    }

    @Test
    void postBooksCreatesBookAndReturnsDto() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        String body = objectMapper.writeValueAsString(Map.of(
                "categoryId", category.getCategoryId(),
                "title", "Created through JPA",
                "description", "Week 4 integration test"
        ));

        String responseBody = mockMvc.perform(post("/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.categoryName").value(category.getName()))
                .andExpect(jsonPath("$.isAvailable").value(true))
                .andReturn().getResponse().getContentAsString();

        JsonNode response = objectMapper.readTree(responseBody);
        Book saved = bookRepository.findById(response.path("bookId").asLong()).orElseThrow();
        assertThat(saved.getTitle()).isEqualTo("Created through JPA");
        assertThat(saved.getDescription()).isEqualTo("Week 4 integration test");
    }

    @Test
    void keywordSearchReturnsMatchingBookAndNoMatchesReturnEmptyList() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        String title = "WeekFourUniqueKeyword" + System.nanoTime();
        bookRepository.save(new Book(category, title, null));

        mockMvc.perform(get("/books").param("keyword", title))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value(title));

        mockMvc.perform(get("/books").param("keyword", "__week04_no_match__"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void categoryFilterKeepsWeek03AscendingOrder() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        String responseBody = mockMvc.perform(get("/books/category/{categoryId}", category.getCategoryId()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        JsonNode books = objectMapper.readTree(responseBody);
        assertThat(books.isArray()).isTrue();
        assertThat(books.size()).isGreaterThan(0);
        for (int index = 0; index < books.size(); index++) {
            assertThat(books.get(index).path("categoryName").asText()).isEqualTo(category.getName());
            if (index > 0) {
                assertThat(books.get(index).path("bookId").asLong())
                        .isGreaterThan(books.get(index - 1).path("bookId").asLong());
            }
        }
    }

    @Test
    void invalidTitleAndMissingCategoryReturnUsefulErrors() throws Exception {
        mockMvc.perform(post("/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":1,\"title\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));

        mockMvc.perform(post("/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":1,\"title\":\"" + "x".repeat(101) + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));

        mockMvc.perform(post("/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Missing category\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));

        mockMvc.perform(post("/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":9223372036854775807,\"title\":\"Unknown category\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CATEGORY_NOT_FOUND"));
    }
}
