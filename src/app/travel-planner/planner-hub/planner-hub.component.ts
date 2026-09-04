import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FooterComponent } from '../../common/footer/footer.component';

/**
 * The planner's front door: the two kinds of thing a signed-in traveller keeps. Kits are what you
 * pack, itineraries are where you go — related enough to live in one section, different enough that
 * a single merged list would read as two unrelated things stacked together.
 */
@Component({
  selector: 'app-planner-hub',
  standalone: true,
  imports: [RouterLink, FooterComponent],
  templateUrl: './planner-hub.component.html',
  styleUrl: './planner-hub.component.css',
})
export class PlannerHubComponent {}
